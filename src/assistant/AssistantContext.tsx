// ============================================================
// VoiceHire — Centralized Website-Wide AI Assistant Controller
// Coordinates voice STT/TTS, navigation, profile updates, job
// search, bookings, geolocation, and live form bridges.
// ============================================================

import { useState, useRef, useCallback, useEffect, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useVoice } from '../hooks/useVoice';
import { useLanguage } from '../i18n/useLanguage.ts';
import { speakInLanguage, stopSpeaking, pauseSpeaking, resumeSpeaking } from '../engine/tts.ts';
import {
  getOpenJobs,
  getJobs,
  saveJob,
  getBookings,
  getBookingsForWorker,
  getBookingsForCustomer,
  getCurrentUser,
  setCurrentUser,
  getWorkers,
  getWorkerById,
  saveWorker,
  getCustomers,
  saveCustomer,
  getJobById,
} from '../store/index.ts';
import {
  acceptBooking,
  createBooking,
  selectWorkerForBooking,
  transitionBooking,
} from '../engine/booking.ts';
import {
  computeJobDistanceKm,
  requestBrowserGeolocation,
  type UserLocationState,
} from '../engine/location.ts';
import {
  formatRupeesSpoken,
  formatJobApplicationConfirmed,
  formatJobCardSpoken,
  formatJobDetailsSpoken,
  formatJobSearchSummarySpeech,
  formatSalarySpoken,
} from '../engine/conversationalFormatter.ts';
import { matchWorkersToJob } from '../engine/matching.ts';
import {
  advanceWorkflow,
  createEmptyCustomerWorkflow,
  createEmptyJobWorkflow,
  createEmptyWorkerWorkflow,
  type ActiveWorkflow,
  type WorkflowStepResult,
} from './workflows.ts';
import {
  planAssistantResponse,
  type AssistantSearchContext,
  type PendingConfirmation,
  type PendingProposal,
} from './intelligence.ts';
import {
  AssistantContext,
  type AssistantMessage,
  type AssistantUIState,
  type FormBridgeHandler,
} from './useAssistant.ts';
import { getAssistantPhrase, localizeAssistantReply } from './i18nReplies.ts';
import { BOOKING_STATUS_LABELS, PROFESSION_LABELS, type Job, type Profession, type Worker } from '../types/index.ts';

export function AssistantProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, setLanguage, ttsEnabled } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [autoListen, setAutoListen] = useState(true);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: getAssistantPhrase(language, 'welcome'),
    },
  ]);

  const [pendingProposal, setPendingProposal] = useState<PendingProposal | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const [activeWorkflow, setActiveWorkflow] = useState<ActiveWorkflow | null>(null);
  const [activeJobs, setActiveJobs] = useState<Job[]>(() => getOpenJobs());
  const [activeWorkers, setActiveWorkers] = useState<Worker[]>(() => getWorkers());
  const [focusedJobIndex, setFocusedJobIndex] = useState(0);
  const [focusedWorkerIndex, setFocusedWorkerIndex] = useState(0);
  const [searchContext, setSearchContext] = useState<AssistantSearchContext>({});
  const [userLocation, setUserLocation] = useState<UserLocationState>({
    status: 'unknown',
    source: 'none',
  });

  const lastSpokenRef = useRef<string>(messages[0].text);
  const formBridgeRef = useRef<FormBridgeHandler | null>(null);
  const submitHandlerRef = useRef<(text: string, fromVoice?: boolean) => Promise<void>>(async () => {});
  const autoListenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasGreetedRef = useRef(false);
  const isOpenRef = useRef(false);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Reset greeting flag when language changes while closed so assistant speaks in the new language
  useEffect(() => {
    if (!isOpenRef.current) {
      hasGreetedRef.current = false;
    }
  }, [language]);

  // Reset greeting flag when language changes while closed so assistant speaks in the new language
  useEffect(() => {
    if (!isOpenRef.current) {
      hasGreetedRef.current = false;
    }
  }, [language]);

  const {
    isSupported: speechSupported,
    status: voiceStatus,
    transcript,
    interimTranscript,
    error: voiceError,
    permissionDenied,
    speechServiceUnavailable,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoice({
    mode: 'tap_to_talk',
    onFinalUtterance: (spokenText) => {
      void submitHandlerRef.current(spokenText, true);
    },
  });

  const appendMessage = useCallback((sender: 'user' | 'assistant', text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [
      ...prev.slice(-14),
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, sender, text },
    ]);
  }, []);

  const speakReply = useCallback(
    (text: string, targetLang = language, followUpListen = false) => {
      if (!text.trim()) return;
      const localized = localizeAssistantReply(text, targetLang);
      lastSpokenRef.current = localized;
      appendMessage('assistant', localized);
      if (!ttsEnabled) return;

      if (autoListenTimerRef.current) {
        clearTimeout(autoListenTimerRef.current);
        autoListenTimerRef.current = null;
      }

      setIsSpeaking(true);
      const started = speakInLanguage(localized, targetLang, {
        onEnd: () => {
          setIsSpeaking(false);
          if (
            followUpListen &&
            autoListen &&
            isOpenRef.current &&
            speechSupported &&
            !speechServiceUnavailable &&
            !permissionDenied
          ) {
            autoListenTimerRef.current = setTimeout(() => {
              if (isOpenRef.current) {
                resetTranscript();
                startListening(targetLang);
              }
            }, 250);
          }
        },
      });
      if (!started) {
        setIsSpeaking(false);
      }
    },
    [
      appendMessage,
      autoListen,
      language,
      permissionDenied,
      resetTranscript,
      speechServiceUnavailable,
      speechSupported,
      startListening,
      ttsEnabled,
    ]
  );

  const stopSpeakingNow = useCallback(() => {
    if (autoListenTimerRef.current) {
      clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
    stopSpeaking();
    setIsSpeaking(false);
    setIsPaused(false);
  }, []);

  const pauseSpeakingNow = useCallback(() => {
    pauseSpeaking();
    setIsPaused(true);
  }, []);

  const resumeSpeakingNow = useCallback(() => {
    resumeSpeaking();
    setIsPaused(false);
  }, []);

  const repeatLast = useCallback(() => {
    if (!lastSpokenRef.current) return;
    if (!ttsEnabled) return;
    setIsSpeaking(true);
    const started = speakInLanguage(lastSpokenRef.current, language, {
      onEnd: () => setIsSpeaking(false),
    });
    if (!started) setIsSpeaking(false);
  }, [language, ttsEnabled]);

  const executeConfirmedAction = useCallback(
    (conf: PendingConfirmation) => {
      const currentUser = getCurrentUser();

      if (conf.type === 'apply_job') {
        const workerId = currentUser?.role === 'worker' ? currentUser.id : 'w1';
        const existing = getBookingsForWorker(workerId).some((b) => b.jobId === conf.job.id);
        if (existing) {
          speakReply(`You have already applied for ${conf.job.title}. Opening Bookings.`);
          navigate('/bookings');
          return;
        }
        const booking = createBooking(conf.job.id, workerId, conf.job.customerId);
        selectWorkerForBooking(booking.id, workerId);
        acceptBooking(booking.id);
        speakReply(formatJobApplicationConfirmed());
        return;
      }

      if (conf.type === 'cancel_job') {
        saveJob({ ...conf.job, status: 'cancelled' });
        setActiveJobs(getOpenJobs());
        speakReply(`Done. I cancelled the job "${conf.job.title}".`);
        return;
      }

      if (conf.type === 'cancel_booking') {
        transitionBooking(conf.booking.id, 'posted');
        speakReply('Okay, I declined and reopened that booking.');
        return;
      }

      if (conf.type === 'confirm_booking') {
        if (conf.booking.status === 'worker_selected') {
          acceptBooking(conf.booking.id);
        } else if (conf.booking.status === 'scope_confirmed') {
          transitionBooking(conf.booking.id, 'booking_confirmed');
        }
        speakReply(`Booking ${conf.booking.id} is confirmed! Opening Bookings.`);
        navigate('/bookings');
        return;
      }

      if (conf.type === 'update_profile_name' && currentUser) {
        setCurrentUser({ ...currentUser, name: conf.newName });
        if (currentUser.role === 'worker') {
          const w = getWorkerById(currentUser.id);
          if (w) saveWorker({ ...w, name: conf.newName });
        } else {
          const c = getCustomers().find((x) => x.id === currentUser.id);
          if (c) saveCustomer({ ...c, name: conf.newName });
        }
        speakReply(`Done. Your profile name is now ${conf.newName}.`);
        return;
      }

      if (conf.type === 'update_availability' && currentUser?.role === 'worker') {
        const w = getWorkerById(currentUser.id);
        if (w) {
          saveWorker({ ...w, availability: conf.availability });
          speakReply(`Done. Your availability is now set to ${conf.availability}.`);
        }
      }
    },
    [navigate, speakReply]
  );

  const confirmPending = useCallback(() => {
    if (pendingConfirmation) {
      const conf = pendingConfirmation;
      setPendingConfirmation(null);
      executeConfirmedAction(conf);
      return;
    }
    if (pendingProposal) {
      const prop = pendingProposal;
      setPendingProposal(null);
      navigate(prop.path);
      speakReply(`Opening ${prop.label}.`);
    }
  }, [executeConfirmedAction, navigate, pendingConfirmation, pendingProposal, speakReply]);

  const rejectPending = useCallback(() => {
    setPendingConfirmation(null);
    setPendingProposal(null);
    speakReply('Okay, cancelled.');
  }, [speakReply]);

  const submitUtterance = useCallback(
    async (rawText: string, fromVoice = false) => {
      const text = rawText.trim();
      if (!text) return;

      const replyWithVoice = (reply: string, targetLang = language) => {
        const isClosing = /^(?:thanks|thank you|bye|goodbye|that's all|cancel|stop)\b/i.test(text);
        speakReply(reply, targetLang, fromVoice && !isClosing);
      };

      appendMessage('user', text);
      setIsProcessing(true);

      try {
        const currentUser = getCurrentUser();
        const userBookings = currentUser
          ? currentUser.role === 'worker'
            ? getBookingsForWorker(currentUser.id)
            : getBookingsForCustomer(currentUser.id)
          : getBookings();

        const plan = planAssistantResponse(text, {
          route: location.pathname,
          currentLanguage: language,
          currentUser,
          hasActiveFormBridge: formBridgeRef.current !== null,
          activeJobs,
          availableWorkers: getWorkers(),
          activeWorkers,
          focusedJobIndex,
          focusedWorkerIndex,
          userBookings,
          searchContext,
          pendingProposal,
          pendingConfirmation,
          activeWorkflow,
        });

        if (plan.updatedSearchContext) {
          setSearchContext(plan.updatedSearchContext);
        }
        if (plan.nextProposal !== undefined) {
          setPendingProposal(plan.nextProposal);
        }
        if (plan.nextConfirmation !== undefined) {
          setPendingConfirmation(plan.nextConfirmation);
        }

        const act = plan.action;

        const handleWorkflowResult = (res: WorkflowStepResult) => {
          setActiveWorkflow(res.workflow);
          if (!res.completedAction) {
            if (res.replyText) replyWithVoice(res.replyText);
            return;
          }

          if (res.completedAction.type === 'submit_worker_profile') {
            const d = res.completedAction.draft;
            const existing = getWorkers().find((w) => w.phone === d.phone);
            const prof = (d.profession || 'household_helper') as Profession;
            const workerRecord: Worker = existing
              ? {
                  ...existing,
                  name: d.name,
                  phone: d.phone,
                  profession: prof,
                  skills: d.skills.length > 0 ? d.skills : [PROFESSION_LABELS[prof]],
                  yearsExperience: Number(d.experience) || 0,
                  location: d.locality,
                  minimumWage: Number(d.wage) || 800,
                  availability: d.availability,
                }
              : {
                  id: `w_${Date.now()}`,
                  name: d.name,
                  phone: d.phone,
                  profession: prof,
                  skills: d.skills.length > 0 ? d.skills : [PROFESSION_LABELS[prof]],
                  yearsExperience: Number(d.experience) || 0,
                  location: d.locality,
                  serviceRadius: 15,
                  minimumWage: Number(d.wage) || 800,
                  availability: d.availability,
                  languages: [language],
                  introduction: `${PROFESSION_LABELS[prof]} from ${d.locality}`,
                  rating: 5.0,
                  totalJobs: 0,
                  joinedDate: new Date().toISOString().split('T')[0],
                  isDemo: false,
                };
            saveWorker(workerRecord);
            setCurrentUser({ id: workerRecord.id, role: 'worker', name: workerRecord.name });
            setActiveWorkers(getWorkers());
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('voicehire:profile-updated'));
            }
            navigate('/profile');
            replyWithVoice(
              existing
                ? `Updated your existing worker profile for ${workerRecord.name} and opened your dashboard.`
                : `Your worker profile for ${workerRecord.name} is saved! Opening your dashboard.`
            );
            return;
          }

          if (res.completedAction.type === 'submit_customer_profile') {
            const d = res.completedAction.draft;
            const existing = getCustomers().find((c) => c.phone === d.phone);
            const customerRecord = existing
              ? { ...existing, name: d.name, location: d.location }
              : {
                  id: `c_${Date.now()}`,
                  name: d.name,
                  phone: d.phone,
                  location: d.location,
                  isDemo: false,
                };
            saveCustomer(customerRecord);
            setCurrentUser({ id: customerRecord.id, role: 'customer', name: customerRecord.name });
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('voicehire:profile-updated'));
            }
            navigate('/profile');
            replyWithVoice(
              `Customer profile for ${customerRecord.name} is saved! Opening your profile.`
            );
            return;
          }

          if (res.completedAction.type === 'submit_job_post') {
            const d = res.completedAction.draft;
            const customerId = currentUser?.role === 'customer' ? currentUser.id : 'c1';
            const category = (d.category || 'household_helper') as Profession;
            const newJob: Job = {
              id: `j_${Date.now()}`,
              customerId,
              title: d.title || `${PROFESSION_LABELS[category]} needed in ${d.location}`,
              category,
              description: d.description,
              location: d.location,
              preferredDate: d.preferredDate,
              budget: Number(d.budget) || 1000,
              paymentType: 'per_job',
              materialsProvided: d.materialsStatus === 'yes',
              requirements: d.requirements,
              status: 'open',
              createdAt: new Date().toISOString().split('T')[0],
              isDemo: false,
            };
            saveJob(newJob);
            setActiveJobs(getOpenJobs());
            const matches = matchWorkersToJob(newJob, getWorkers());
            navigate('/hire');
            replyWithVoice(
              `Published your job "${newJob.title}" for ${formatRupeesSpoken(newJob.budget)}. Found ${matches.length} matching local worker${matches.length === 1 ? '' : 's'}.`
            );
          }
        };

        switch (act.type) {
          case 'start_worker_registration': {
            const wf = createEmptyWorkerWorkflow(language);
            handleWorkflowResult(advanceWorkflow(wf, act.utterance));
            break;
          }

          case 'start_customer_registration': {
            const wf = createEmptyCustomerWorkflow();
            handleWorkflowResult(advanceWorkflow(wf, act.utterance));
            break;
          }

          case 'start_job_posting': {
            const wf = createEmptyJobWorkflow();
            handleWorkflowResult(advanceWorkflow(wf, act.utterance));
            break;
          }

          case 'advance_workflow': {
            if (activeWorkflow) {
              handleWorkflowResult(advanceWorkflow(activeWorkflow, act.utterance));
            }
            break;
          }

          case 'search_workers': {
            let list = getWorkers();
            if (act.profession) list = list.filter((w) => w.profession === act.profession);
            if (act.availableOnly) list = list.filter((w) => w.availability === 'available');

            let usedNearbyFallback = false;
            if (act.location) {
              const loc = act.location.toLowerCase();
              const exactLoc = list.filter((w) => w.location.toLowerCase().includes(loc));
              if (exactLoc.length > 0) {
                list = exactLoc;
              } else if (list.length > 0) {
                usedNearbyFallback = true;
              } else {
                list = [];
              }
            }
            if (act.limit && act.limit > 0) list = list.slice(0, act.limit);

            setActiveWorkers(list);
            setFocusedWorkerIndex(0);
            navigate('/hire');

            if (list.length === 0) {
              replyWithVoice('I could not find matching workers right now. You can browse all workers on Hire Workers.');
            } else {
              const names = list
                .slice(0, 3)
                .map((w) => `${w.name}, ${PROFESSION_LABELS[w.profession]} in ${w.location}, ${formatRupeesSpoken(w.minimumWage)} per day`)
                .join('; ');
              const prefix = usedNearbyFallback
                ? `No exact match in ${act.location}, so I checked nearby Chittoor District and found ${list.length} worker${list.length > 1 ? 's' : ''}`
                : `I found ${list.length} worker${list.length > 1 ? 's' : ''}`;
              replyWithVoice(
                `${prefix}: ${names}. Say "next worker" or "tell me about this worker" for more.`
              );
            }
            break;
          }

          case 'show_completed_jobs': {
            const completed = userBookings.filter(
              (b) => b.status === 'work_completed' || b.status === 'completion_confirmed'
            );
            navigate('/bookings');
            if (completed.length === 0) {
              replyWithVoice('You do not have any completed jobs yet. Opening Bookings.');
            } else {
              const titles = completed
                .slice(0, 3)
                .map((b) => getJobById(b.jobId)?.title ?? b.id)
                .join(', ');
              replyWithVoice(`You have ${completed.length} completed job${completed.length > 1 ? 's' : ''}: ${titles}.`);
            }
            break;
          }

          case 'focus_worker': {
            const w = activeWorkers[act.index];
            if (w) {
              setFocusedWorkerIndex(act.index);
              replyWithVoice(
                `Worker ${act.index + 1}: ${w.name}, ${PROFESSION_LABELS[w.profession]} in ${w.location}, ${w.yearsExperience} years experience, ${formatRupeesSpoken(w.minimumWage)} per day, currently ${w.availability}.`
              );
            }
            break;
          }

          case 'read_worker_details': {
            const w = activeWorkers[act.index];
            if (w) {
              replyWithVoice(
                `${w.name} is a ${PROFESSION_LABELS[w.profession]} in ${w.location} with ${w.yearsExperience} years of experience. Skills: ${w.skills.join(', ')}. Daily rate: ${formatRupeesSpoken(w.minimumWage)}. Status: ${w.availability}.`
              );
            }
            break;
          }

          case 'stop_speaking':
            stopSpeakingNow();
            break;

          case 'repeat':
            repeatLast();
            break;

          case 'cancel_pending':
            setPendingConfirmation(null);
            setPendingProposal(null);
            speakReply(plan.replyText || 'Okay, cancelled.');
            break;

          case 'confirm_pending':
            if (pendingConfirmation) {
              const c = pendingConfirmation;
              setPendingConfirmation(null);
              executeConfirmedAction(c);
            }
            break;

          case 'accept_proposal':
            if (pendingProposal) {
              const p = pendingProposal;
              setPendingProposal(null);
              navigate(p.path);
              speakReply(plan.replyText);
            }
            break;

          case 'navigate':
            navigate(act.path);
            speakReply(plan.replyText);
            break;

          case 'go_back':
            navigate(-1);
            speakReply(plan.replyText);
            break;

          case 'switch_language':
            setLanguage(act.language, true);
            appendMessage('assistant', getAssistantPhrase(act.language, 'welcome'));
            break;

          case 'search_jobs': {
            let matches = getOpenJobs();
            if (act.profession) {
              matches = matches.filter((j) => j.category === act.profession);
            }
            if (act.location) {
              const locLower = act.location.toLowerCase();
              const locMatches = matches.filter(
                (j) =>
                  j.location.toLowerCase().includes(locLower) ||
                  locLower.includes(j.location.toLowerCase()) ||
                  (locLower.includes('chittoor') && j.location.toLowerCase().includes('chittoor'))
              );
              if (locMatches.length > 0) matches = locMatches;
            }
            setActiveJobs(matches);
            setFocusedJobIndex(0);
            navigate('/find-work');
            const dist = computeJobDistanceKm(userLocation, matches[0]);
            speakReply(
              formatJobSearchSummarySpeech(matches, {
                locationLabel: act.location || undefined,
                firstJobDistanceKm: dist,
              })
            );
            break;
          }

          case 'search_nearby_gps': {
            speakReply(plan.replyText);
            const geo = await requestBrowserGeolocation();
            setUserLocation(geo);
            let matches = getOpenJobs();
            if (act.profession) {
              matches = matches.filter((j) => j.category === act.profession);
            }
            if (geo.status === 'granted') {
              matches = [...matches].sort((a, b) => {
                const da = computeJobDistanceKm(geo, a) ?? 9999;
                const db = computeJobDistanceKm(geo, b) ?? 9999;
                return da - db;
              });
              setActiveJobs(matches);
              setFocusedJobIndex(0);
              navigate('/find-work');
              const firstDist = matches[0] ? computeJobDistanceKm(geo, matches[0]) : null;
              speakReply(
                formatJobSearchSummarySpeech(matches, {
                  locationLabel: 'your location',
                  firstJobDistanceKm: firstDist,
                })
              );
            } else {
              setActiveJobs(matches);
              setFocusedJobIndex(0);
              speakReply(
                geo.error ??
                  'I could not access GPS location. Tell me your town, like Chittoor or Tirupati, and I will search there.'
              );
            }
            break;
          }

          case 'focus_job': {
            const job = activeJobs[act.index];
            if (job) {
              setFocusedJobIndex(act.index);
              const dist = computeJobDistanceKm(userLocation, job);
              speakReply(formatJobCardSpoken(job, { distanceKm: dist, includeFollowUp: true }));
            }
            break;
          }

          case 'read_job_details': {
            const job = activeJobs[act.index];
            if (job) {
              const dist = computeJobDistanceKm(userLocation, job);
              speakReply(formatJobDetailsSpoken(job, dist));
            }
            break;
          }

          case 'read_job_salary': {
            const job = activeJobs[act.index];
            if (job) {
              speakReply(formatSalarySpoken(job));
            }
            break;
          }

          case 'propose_apply_job':
            speakReply(plan.replyText);
            break;

          case 'show_posted_jobs': {
            const allJobs = getJobs();
            setActiveJobs(allJobs);
            setFocusedJobIndex(0);
            navigate('/hire');
            speakReply(
              allJobs.length > 0
                ? `Showing ${allJobs.length} posted jobs. You can say "Edit my second job" or "Cancel my job".`
                : 'No posted jobs yet.'
            );
            break;
          }

          case 'edit_posted_job': {
            const pool = activeJobs.length > 0 ? activeJobs : getJobs();
            const target = pool[act.index];
            if (!target) {
              speakReply('I could not find that job number in the current list.');
            } else {
              navigate(`/hire/post-job?editJobId=${target.id}`);
              speakReply(`Opening edit form for ${target.title}.`);
            }
            break;
          }

          case 'propose_cancel_job':
          case 'propose_cancel_booking':
          case 'propose_update_name':
          case 'propose_update_availability':
            speakReply(plan.replyText);
            break;

          case 'show_bookings': {
            navigate('/bookings');
            if (userBookings.length === 0) {
              speakReply('You do not have any bookings or applications yet.');
            } else {
              const latest = userBookings[0];
              const job = getJobById(latest.jobId);
              speakReply(
                `You have ${userBookings.length} booking${userBookings.length > 1 ? 's' : ''}. Your latest one${job ? ` for ${job.title}` : ''} is currently "${BOOKING_STATUS_LABELS[latest.status]}".`
              );
            }
            break;
          }

          case 'read_profile': {
            if (!currentUser) {
              replyWithVoice('You are not signed in yet.');
              break;
            }
            if (currentUser.role === 'worker') {
              const w = getWorkerById(currentUser.id);
              if (w) {
                replyWithVoice(
                  `You are signed in as worker ${w.name}, a ${w.profession} in ${w.location} with ${w.yearsExperience} years of experience, ${formatSalarySpoken({ budget: w.minimumWage, paymentType: 'per_day' })}, phone ${w.phone}, currently ${w.availability}.`
                );
              }
            } else {
              const c = getCustomers().find((x) => x.id === currentUser.id);
              if (c) {
                replyWithVoice(
                  `You are signed in as job provider ${c.name} in ${c.location}, phone ${c.phone}.`
                );
              }
            }
            break;
          }

          case 'update_profile_fields': {
            if (currentUser?.role === 'worker') {
              const w = getWorkerById(currentUser.id);
              if (w) {
                saveWorker({
                  ...w,
                  ...(act.patch.name ? { name: act.patch.name } : {}),
                  ...(act.patch.phone ? { phone: act.patch.phone } : {}),
                  ...(act.patch.location ? { location: act.patch.location } : {}),
                  ...(act.patch.profession ? { profession: act.patch.profession } : {}),
                  ...(act.patch.dailyWage !== undefined ? { minimumWage: act.patch.dailyWage } : {}),
                  ...(act.patch.experienceYears !== undefined ? { yearsExperience: act.patch.experienceYears } : {}),
                  ...(act.patch.availability ? { availability: act.patch.availability } : {}),
                  ...(act.patch.skills ? { skills: act.patch.skills } : {}),
                  ...(act.patch.bio ? { introduction: act.patch.bio } : {}),
                });
              }
            } else if (currentUser?.role === 'customer') {
              const c = getCustomers().find((x) => x.id === currentUser.id);
              if (c) {
                saveCustomer({
                  ...c,
                  ...(act.patch.name ? { name: act.patch.name } : {}),
                  ...(act.patch.phone ? { phone: act.patch.phone } : {}),
                  ...(act.patch.location ? { location: act.patch.location } : {}),
                });
              }
            }
            if (act.patch.location) {
              setUserLocation({ status: 'manual', locality: act.patch.location, source: 'manual' });
            }
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('voicehire:profile-updated'));
            }
            replyWithVoice(plan.replyText);
            break;
          }

          case 'update_location_direct':
            if (currentUser?.role === 'worker') {
              const w = getWorkerById(currentUser.id);
              if (w) saveWorker({ ...w, location: act.location });
            } else if (currentUser?.role === 'customer') {
              const c = getCustomers().find((x) => x.id === currentUser.id);
              if (c) saveCustomer({ ...c, location: act.location });
            }
            setUserLocation({ status: 'manual', locality: act.location, source: 'manual' });
            speakReply(plan.replyText);
            break;

          case 'forward_to_form': {
            const formReply = formBridgeRef.current?.(act.utterance);
            if (formReply) {
              speakReply(formReply);
            }
            break;
          }

          default:
            if (plan.replyText) {
              replyWithVoice(plan.replyText);
            }
            break;
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [
      activeJobs,
      activeWorkers,
      activeWorkflow,
      appendMessage,
      executeConfirmedAction,
      focusedJobIndex,
      focusedWorkerIndex,
      language,
      location.pathname,
      navigate,
      pendingConfirmation,
      pendingProposal,
      repeatLast,
      searchContext,
      setLanguage,
      speakReply,
      stopSpeakingNow,
      userLocation,
    ]
  );

  useEffect(() => {
    submitHandlerRef.current = submitUtterance;
  }, [submitUtterance]);

  const startMic = useCallback(() => {
    stopSpeakingNow();
    resetTranscript();
    setIsOpen(true);
    startListening(language);
  }, [language, resetTranscript, startListening, stopSpeakingNow]);

  const stopMic = useCallback(() => {
    stopListening();
  }, [stopListening]);

  const cancelPending = useCallback(() => {
    stopSpeakingNow();
    if (voiceStatus === 'listening') stopListening();
    setPendingConfirmation(null);
    setPendingProposal(null);
  }, [stopListening, stopSpeakingNow, voiceStatus]);

  const registerFormBridge = useCallback((handler: FormBridgeHandler | null) => {
    formBridgeRef.current = handler;
  }, []);

  const derivedState: AssistantUIState =
    voiceStatus === 'listening'
      ? 'listening'
      : isProcessing || voiceStatus === 'processing'
        ? 'processing'
        : isSpeaking
          ? 'speaking'
          : pendingConfirmation
            ? 'waiting_confirmation'
            : voiceStatus === 'error'
              ? 'error'
              : 'idle';

  const currentUser = getCurrentUser();
  const userBookings = currentUser
    ? currentUser.role === 'worker'
      ? getBookingsForWorker(currentUser.id)
      : getBookingsForCustomer(currentUser.id)
    : getBookings();

  const localizedMessages = messages.map((m) =>
    m.id === 'welcome' ? { ...m, text: getAssistantPhrase(language, 'welcome') } : m
  );

  return (
    <AssistantContext.Provider
      value={{
        isOpen,
        openAssistant: () => {
          setIsOpen(true);
          if (!hasGreetedRef.current) {
            hasGreetedRef.current = true;
            const welcomeText = getAssistantPhrase(language, 'welcome');
            lastSpokenRef.current = welcomeText;
            if (ttsEnabled) {
              setIsSpeaking(true);
              const started = speakInLanguage(welcomeText, language, {
                onEnd: () => {
                  setIsSpeaking(false);
                  if (autoListen && isOpenRef.current && speechSupported && !speechServiceUnavailable && !permissionDenied) {
                    resetTranscript();
                    startListening(language);
                  }
                },
              });
              if (!started) setIsSpeaking(false);
            }
          }
        },
        closeAssistant: () => {
          if (autoListenTimerRef.current) {
            clearTimeout(autoListenTimerRef.current);
            autoListenTimerRef.current = null;
          }
          if (voiceStatus === 'listening') stopListening();
          stopSpeakingNow();
          setIsOpen(false);
        },
        state: derivedState,
        messages: localizedMessages,
        transcript,
        interimTranscript,
        error: voiceError,
        speechSupported,
        speechServiceUnavailable,
        permissionDenied,
        autoListen,
        setAutoListen,
        pendingConfirmation,
        pendingProposal,
        activeWorkflow,
        activeJobs,
        activeWorkers,
        focusedJobIndex,
        focusedWorkerIndex,
        userBookings,
        userLocation,
        startMic,
        stopMic,
        submitUtterance,
        isPaused,
        pauseSpeakingNow,
        resumeSpeakingNow,
        stopSpeakingNow,
        repeatLast,
        cancelPending,
        confirmPending,
        rejectPending,
        confirmWorkflow: () => {
          if (activeWorkflow) {
            void submitHandlerRef.current('confirm', false);
          }
        },
        cancelWorkflow: () => {
          setActiveWorkflow(null);
          speakReply('Workflow cancelled.');
        },
        registerFormBridge,
      }}
    >
      {children}
    </AssistantContext.Provider>
  );
}
