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
  getSavedLocation,
  saveUserLocation,
  searchWorkers,
  searchJobs,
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
import { matchWorkersToJob } from '../engine/matching.ts';
import { computeWorkerAnalytics } from '../engine/analytics.ts';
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
import {
  formatAssistantTemplate,
  formatDateForLang,
  formatRupeesForLang,
  getAssistantPhrase,
  localizeAssistantReply,
} from './i18nReplies.ts';
import {
  localizeAvailability,
  localizeBookingStatus,
  localizeJob,
  localizeLocation,
  localizeProfession,
  localizeWorker,
  transliterateText,
} from '../engine/contentLocalizer.ts';
import { PROFESSION_LABELS, type Job, type Profession, type Worker } from '../types/index.ts';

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
          const localizedJob = localizeJob(conf.job, language);
          speakReply(formatAssistantTemplate(language, 'alreadyApplied', { title: localizedJob.title }));
          navigate('/bookings');
          return;
        }
        const booking = createBooking(conf.job.id, workerId, conf.job.customerId);
        selectWorkerForBooking(booking.id, workerId);
        acceptBooking(booking.id);
        speakReply(getAssistantPhrase(language, 'applicationConfirmed'));
        return;
      }

      if (conf.type === 'hire_worker') {
        const customerId = currentUser?.role === 'customer' ? currentUser.id : 'c1';
        const openJobs = getOpenJobs();
        const matchingJob =
          openJobs.find((j) => j.category === conf.worker.profession) ?? openJobs[0];
        if (!matchingJob) {
          speakReply('Please post a job first before hiring a worker. Opening Post Job.');
          navigate('/hire/post-job');
          return;
        }
        const booking = createBooking(matchingJob.id, conf.worker.id, customerId);
        selectWorkerForBooking(booking.id, conf.worker.id);
        speakReply(
          `Your hiring request for ${transliterateText(conf.worker.name, language)} has been created! Opening Bookings.`
        );
        navigate('/bookings');
        return;
      }

      if (conf.type === 'cancel_job') {
        saveJob({ ...conf.job, status: 'cancelled' });
        setActiveJobs(getOpenJobs());
        const localizedJob = localizeJob(conf.job, language);
        speakReply(formatAssistantTemplate(language, 'jobCancelled', { title: localizedJob.title }));
        return;
      }

      if (conf.type === 'cancel_booking') {
        transitionBooking(conf.booking.id, 'posted');
        speakReply(getAssistantPhrase(language, 'bookingDeclined'));
        return;
      }

      if (conf.type === 'confirm_booking') {
        if (conf.booking.status === 'worker_selected') {
          acceptBooking(conf.booking.id);
        } else if (conf.booking.status === 'scope_confirmed') {
          transitionBooking(conf.booking.id, 'booking_confirmed');
        }
        speakReply(formatAssistantTemplate(language, 'bookingConfirmed', { id: conf.booking.id }));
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
        speakReply(formatAssistantTemplate(language, 'profileNameUpdated', { name: transliterateText(conf.newName, language) }));
        return;
      }

      if (conf.type === 'update_availability' && currentUser?.role === 'worker') {
        const w = getWorkerById(currentUser.id);
        if (w) {
          saveWorker({ ...w, availability: conf.availability });
          speakReply(
            formatAssistantTemplate(language, 'availabilityUpdated', {
              availability: localizeAvailability(conf.availability, language),
            })
          );
        }
      }
    },
    [language, navigate, speakReply]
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
      speakReply(formatAssistantTemplate(language, 'openingPage', { page: transliterateText(prop.label, language) }));
    }
  }, [executeConfirmedAction, language, navigate, pendingConfirmation, pendingProposal, speakReply]);

  const rejectPending = useCallback(() => {
    setPendingConfirmation(null);
    setPendingProposal(null);
    speakReply(getAssistantPhrase(language, 'cancelled'));
  }, [language, speakReply]);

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
          previousAssistantReply: lastSpokenRef.current,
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
                  sourceLanguage: language,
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
                  sourceLanguage: language,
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
              formatAssistantTemplate(language, existing ? 'workerUpdated' : 'workerSaved', {
                name: transliterateText(workerRecord.name, language),
              })
            );
            return;
          }

          if (res.completedAction.type === 'submit_customer_profile') {
            const d = res.completedAction.draft;
            const existing = getCustomers().find((c) => c.phone === d.phone);
            const customerRecord = existing
              ? { ...existing, name: d.name, location: d.location, sourceLanguage: language }
              : {
                  id: `c_${Date.now()}`,
                  name: d.name,
                  phone: d.phone,
                  location: d.location,
                  sourceLanguage: language,
                  isDemo: false,
                };
            saveCustomer(customerRecord);
            setCurrentUser({ id: customerRecord.id, role: 'customer', name: customerRecord.name });
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('voicehire:profile-updated'));
            }
            navigate('/profile');
            replyWithVoice(
              formatAssistantTemplate(language, 'customerSaved', {
                name: transliterateText(customerRecord.name, language),
              })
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
              sourceLanguage: language,
              isDemo: false,
            };
            saveJob(newJob);
            setActiveJobs(getOpenJobs());
            const matches = matchWorkersToJob(newJob, getWorkers());
            navigate('/hire');
            const localizedJob = localizeJob(newJob, language);
            replyWithVoice(
              formatAssistantTemplate(language, 'jobPublished', {
                title: localizedJob.title,
                budget: formatRupeesForLang(newJob.budget, language),
                count: matches.length,
              })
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
            const wf = createEmptyCustomerWorkflow(language);
            handleWorkflowResult(advanceWorkflow(wf, act.utterance));
            break;
          }

          case 'start_job_posting': {
            const wf = createEmptyJobWorkflow(language);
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
            const savedLoc = getSavedLocation();
            let targetCity = act.city;
            let targetState = act.state;
            let targetScope = act.scope;

            if (act.useSavedCity && !targetCity && !targetState) {
              if (savedLoc.city || userLocation.city) {
                targetCity = savedLoc.city ?? userLocation.city;
                targetState = savedLoc.state ?? userLocation.state;
                targetScope = 'local';
              } else if (savedLoc.state || userLocation.state) {
                targetState = savedLoc.state ?? userLocation.state;
                targetScope = 'state';
              } else {
                const geo = await requestBrowserGeolocation();
                setUserLocation(geo);
                if (geo.status === 'granted' && geo.city) {
                  targetCity = geo.city;
                  targetState = geo.state;
                  targetScope = 'local';
                  saveUserLocation({
                    city: geo.city,
                    state: geo.state,
                    coords: geo.coords,
                    source: 'gps',
                    scope: 'local',
                  });
                } else {
                  navigate('/hire');
                  replyWithVoice(getAssistantPhrase(language, 'askArea'));
                  break;
                }
              }
            }

            let list = searchWorkers('', {
              profession: act.profession || undefined,
              skill: act.skill,
              city: targetCity,
              state: targetState,
              location: !targetCity && !targetState ? act.location : undefined,
              scope: targetScope,
              availability: act.availableOnly ? 'available' : undefined,
              language: act.languageFilter,
              minExperience: act.minExperience,
              minRating: act.minRating,
              maxWage: act.maxWage,
            });
            let usedNearbyFallback = false;
            if (list.length === 0 && (targetCity || act.location)) {
              const broader = searchWorkers('', {
                profession: act.profession || undefined,
                skill: act.skill,
                state: targetState,
                scope: targetState ? 'state' : 'india',
                availability: act.availableOnly ? 'available' : undefined,
                language: act.languageFilter,
                minExperience: act.minExperience,
                minRating: act.minRating,
              });
              if (broader.length > 0) {
                list = broader;
                usedNearbyFallback = true;
              }
            }
            if (act.sortBy === 'cheapest') {
              list = [...list].sort((a, b) => a.minimumWage - b.minimumWage || b.rating - a.rating);
            } else if (act.sortBy === 'highest_rated') {
              list = [...list].sort((a, b) => b.rating - a.rating || b.yearsExperience - a.yearsExperience);
            }
            if (act.limit && act.limit > 0) list = list.slice(0, act.limit);

            setActiveWorkers(list);
            setFocusedWorkerIndex(0);
            const params = new URLSearchParams();
            if (act.profession) params.set('profession', act.profession);
            if (targetCity) params.set('city', targetCity);
            else if (targetState) params.set('state', targetState);
            if (targetScope === 'india') params.set('scope', 'india');
            navigate(`/hire${params.toString() ? `?${params.toString()}` : ''}`);

            if (list.length === 0) {
              replyWithVoice(getAssistantPhrase(language, 'noWorkersFound'));
            } else {
              const names = list
                .slice(0, 3)
                .map((raw) => {
                  const w = localizeWorker(raw, language);
                  return `${w.name}, ${localizeProfession(w.profession, language)} (${w.location}, ${formatRupeesForLang(w.minimumWage, language)})`;
                })
                .join('; ');
              if (usedNearbyFallback) {
                replyWithVoice(
                  formatAssistantTemplate(language, 'workersNearbyFallback', {
                    location: localizeLocation(act.location ?? '', language),
                    count: list.length,
                    summary: names,
                  })
                );
              } else {
                replyWithVoice(
                  formatAssistantTemplate(language, 'workersFound', {
                    count: list.length,
                    summary: names,
                  })
                );
              }
            }
            break;
          }

          case 'show_completed_jobs': {
            const completed = userBookings.filter(
              (b) => b.status === 'work_completed' || b.status === 'completion_confirmed'
            );
            navigate('/bookings');
            if (completed.length === 0) {
              replyWithVoice(getAssistantPhrase(language, 'noCompletedJobs'));
            } else {
              const titles = completed
                .slice(0, 3)
                .map((b) => {
                  const j = getJobById(b.jobId);
                  return j ? localizeJob(j, language).title : b.id;
                })
                .join(', ');
              replyWithVoice(
                formatAssistantTemplate(language, 'completedJobsCount', {
                  count: completed.length,
                  titles,
                })
              );
            }
            break;
          }

          case 'focus_worker': {
            const raw = activeWorkers[act.index];
            if (raw) {
              const w = localizeWorker(raw, language);
              setFocusedWorkerIndex(act.index);
              replyWithVoice(
                formatAssistantTemplate(language, 'workerFocus', {
                  index: act.index + 1,
                  name: w.name,
                  trade: localizeProfession(w.profession, language),
                  location: w.location,
                  experience: w.yearsExperience,
                  wage: formatRupeesForLang(w.minimumWage, language),
                  availability: localizeAvailability(w.availability, language),
                })
              );
            }
            break;
          }

          case 'read_worker_details': {
            const raw = activeWorkers[act.index];
            if (raw) {
              const w = localizeWorker(raw, language);
              replyWithVoice(
                formatAssistantTemplate(language, 'workerDetails', {
                  name: w.name,
                  trade: localizeProfession(w.profession, language),
                  location: w.location,
                  experience: w.yearsExperience,
                  skills: w.skills.join(', '),
                  wage: formatRupeesForLang(w.minimumWage, language),
                  availability: localizeAvailability(w.availability, language),
                })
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
            const savedLoc = getSavedLocation();
            const targetCity = act.city ?? (act.useSavedCity ? savedLoc.city : undefined);
            const targetState = act.state ?? (act.useSavedCity ? savedLoc.state : undefined);
            let matches = searchJobs('', {
              profession: act.profession || undefined,
              city: targetCity,
              state: targetState,
              location: !targetCity && !targetState ? act.location : undefined,
              scope: act.scope,
            });
            if (typeof act.maxBudget === 'number' && act.maxBudget > 0) {
              matches = matches.filter((j) => j.budget <= act.maxBudget!);
            }
            setActiveJobs(matches);
            setFocusedJobIndex(0);
            const params = new URLSearchParams();
            if (act.profession) params.set('profession', act.profession);
            if (targetCity) params.set('city', targetCity);
            else if (targetState) params.set('state', targetState);
            if (act.scope === 'india') params.set('scope', 'india');
            navigate(`/find-work${params.toString() ? `?${params.toString()}` : ''}`);
            if (matches.length === 0) {
              speakReply(getAssistantPhrase(language, 'noJobsFound'));
            } else {
              const summary = matches
                .slice(0, 3)
                .map((raw) => {
                  const j = localizeJob(raw, language);
                  return `${j.title} (${j.location}, ${formatRupeesForLang(j.budget, language)})`;
                })
                .join('; ');
              speakReply(
                formatAssistantTemplate(language, 'jobsFound', {
                  count: matches.length,
                  summary,
                })
              );
            }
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
              if (matches.length === 0) {
                speakReply(getAssistantPhrase(language, 'noJobsFound'));
              } else {
                const summary = matches
                  .slice(0, 3)
                  .map((raw) => {
                    const j = localizeJob(raw, language);
                    return `${j.title} (${j.location}, ${formatRupeesForLang(j.budget, language)})`;
                  })
                  .join('; ');
                speakReply(
                  formatAssistantTemplate(language, 'jobsFound', {
                    count: matches.length,
                    summary,
                  })
                );
              }
            } else {
              setActiveJobs(matches);
              setFocusedJobIndex(0);
              speakReply(getAssistantPhrase(language, 'gpsUnavailable'));
            }
            break;
          }

          case 'focus_job': {
            const raw = activeJobs[act.index];
            if (raw) {
              const job = localizeJob(raw, language);
              setFocusedJobIndex(act.index);
              speakReply(
                formatAssistantTemplate(language, 'jobCard', {
                  trade: localizeProfession(job.category, language),
                  location: job.location,
                  date: formatDateForLang(job.preferredDate, language),
                  pay: formatRupeesForLang(job.budget, language),
                })
              );
            }
            break;
          }

          case 'read_job_details': {
            const raw = activeJobs[act.index];
            if (raw) {
              const job = localizeJob(raw, language);
              speakReply(
                formatAssistantTemplate(language, 'jobDetails', {
                  title: job.title,
                  trade: localizeProfession(job.category, language),
                  location: job.location,
                  date: formatDateForLang(job.preferredDate, language),
                  pay: formatRupeesForLang(job.budget, language),
                  description: job.description,
                })
              );
            }
            break;
          }

          case 'read_job_salary': {
            const job = activeJobs[act.index];
            if (job) {
              speakReply(
                formatAssistantTemplate(language, 'jobSalary', {
                  pay: formatRupeesForLang(job.budget, language),
                })
              );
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
                ? formatAssistantTemplate(language, 'postedJobsCount', { count: allJobs.length })
                : getAssistantPhrase(language, 'noPostedJobs')
            );
            break;
          }

          case 'edit_posted_job': {
            const pool = activeJobs.length > 0 ? activeJobs : getJobs();
            const target = pool[act.index];
            if (!target) {
              speakReply(getAssistantPhrase(language, 'jobNumberNotFound'));
            } else {
              const localized = localizeJob(target, language);
              navigate(`/hire/post-job?editJobId=${target.id}`);
              speakReply(formatAssistantTemplate(language, 'openingEditJob', { title: localized.title }));
            }
            break;
          }

          case 'propose_cancel_job':
          case 'propose_cancel_booking':
          case 'propose_update_name':
          case 'propose_update_availability':
          case 'propose_hire_worker':
            speakReply(plan.replyText);
            break;

          case 'read_analytics': {
            if (!currentUser || currentUser.role !== 'worker') {
              replyWithVoice(getAssistantPhrase(language, 'workerProfileNeededForAvail'));
              break;
            }
            const w = getWorkerById(currentUser.id);
            if (!w) break;
            const report = computeWorkerAnalytics(w, getBookingsForWorker(w.id), getOpenJobs());
            if (act.focus === 'views') {
              replyWithVoice(report.untrackedMetricsNote);
            } else if (act.focus === 'rating') {
              replyWithVoice(
                report.averageRating !== null
                  ? `Your average rating is ${report.averageRating} stars across ${report.reviewCount} reviews, with ${report.completedBookings} completed jobs.`
                  : 'You do not have any ratings or reviews yet.'
              );
            } else if (act.focus === 'improve') {
              replyWithVoice(
                report.recommendations.length > 0
                  ? `Your profile is ${report.completenessPercent}% complete. ${report.recommendations.slice(0, 2).join(' ')}`
                  : 'Your profile is 100% complete with photo, skills, introduction, and portfolio!'
              );
            } else {
              replyWithVoice(
                `Profile completeness: ${report.completenessPercent}%. Bookings: ${report.totalBookings} (${report.completedBookings} completed). Matching open jobs: ${report.matchingOpenJobsCount}. ${report.untrackedMetricsNote}`
              );
            }
            break;
          }

          case 'share_work_location':
            navigate('/bookings');
            speakReply(
              'Opening Bookings so you can enter and share the exact workplace address and map pin with the confirmed worker.'
            );
            break;

          case 'read_work_location': {
            const withLoc = userBookings.find((b) => b.workLocation);
            if (!withLoc || !withLoc.workLocation) {
              speakReply('The hirer has not shared the exact workplace address for your booking yet.');
            } else {
              const wl = withLoc.workLocation;
              const area = [wl.address, wl.landmark ? `near ${wl.landmark}` : '', wl.city, wl.state]
                .filter(Boolean)
                .join(', ');
              speakReply(`Your workplace location is ${area}. Opening Bookings to view the map.`);
              navigate('/bookings');
            }
            break;
          }

          case 'show_bookings': {
            navigate('/bookings');
            if (userBookings.length === 0) {
              speakReply(getAssistantPhrase(language, 'noBookings'));
            } else {
              const latest = userBookings[0];
              const rawJob = getJobById(latest.jobId);
              const title = rawJob ? localizeJob(rawJob, language).title : latest.id;
              speakReply(
                formatAssistantTemplate(language, 'bookingsCount', {
                  count: userBookings.length,
                  title,
                  status: localizeBookingStatus(latest.status, language),
                })
              );
            }
            break;
          }

          case 'read_profile': {
            if (!currentUser) {
              replyWithVoice(getAssistantPhrase(language, 'notSignedIn'));
              break;
            }
            if (currentUser.role === 'worker') {
              const rawW = getWorkerById(currentUser.id);
              if (rawW) {
                const w = localizeWorker(rawW, language);
                replyWithVoice(
                  formatAssistantTemplate(language, 'readWorkerProfile', {
                    name: w.name,
                    trade: localizeProfession(w.profession, language),
                    location: w.location,
                    experience: w.yearsExperience,
                    wage: formatRupeesForLang(w.minimumWage, language),
                    phone: w.phone,
                    availability: localizeAvailability(w.availability, language),
                  })
                );
              }
            } else {
              const c = getCustomers().find((x) => x.id === currentUser.id);
              if (c) {
                replyWithVoice(
                  formatAssistantTemplate(language, 'readCustomerProfile', {
                    name: transliterateText(c.name, language),
                    location: localizeLocation(c.location, language),
                    phone: c.phone,
                  })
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
              if (w) saveWorker({ ...w, location: act.location, city: act.city, state: act.state });
            } else if (currentUser?.role === 'customer') {
              const c = getCustomers().find((x) => x.id === currentUser.id);
              if (c) saveCustomer({ ...c, location: act.location, city: act.city, state: act.state });
            }
            saveUserLocation({
              city: act.city,
              state: act.state,
              locality: act.location !== 'All India' ? act.location : undefined,
              source: 'voice',
              scope: act.scope ?? (act.city ? 'local' : act.state ? 'state' : 'india'),
            });
            setUserLocation({
              status: 'manual',
              locality: act.location,
              city: act.city,
              state: act.state,
              source: 'manual',
            });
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
      userLocation.city,
      userLocation.state,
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
          speakReply(getAssistantPhrase(language, 'workflowCancelled'));
        },
        registerFormBridge,
      }}
    >
      {children}
    </AssistantContext.Provider>
  );
}
