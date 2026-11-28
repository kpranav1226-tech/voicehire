// ============================================================
// VoiceHire — Translation Dictionary Keys & Schema
// ============================================================

export interface TranslationDictionary {
  // Navigation & Global
  'nav.home': string;
  'nav.findWork': string;
  'nav.hire': string;
  'nav.bookings': string;
  'nav.profile': string;
  'nav.postJob': string;
  'nav.language': string;
  'nav.area': string;

  // Language Selection & Voice Switching
  'lang.title': string;
  'lang.subtitle': string;
  'lang.voicePrompt': string;
  'lang.speakCommand': string;
  'lang.listeningCommand': string;
  'lang.manualFallback': string;
  'lang.selectedLabel': string;
  'lang.continueBtn': string;
  'lang.switchedConfirmation': string;
  'lang.ambiguousError': string;
  'lang.unrecognizedError': string;
  'lang.ttsAvailable': string;
  'lang.ttsUnavailable': string;
  'lang.ttsToggle': string;
  'lang.voiceCommandsHint': string;

  // Home Screen
  'home.eyebrow': string;
  'home.heroTitle': string;
  'home.heroAccent': string;
  'home.heroSubtitle': string;
  'home.browseWorkers': string;
  'home.findWorkBtn': string;
  'home.chooseLangBanner': string;
  'home.quickLookup': string;
  'home.profilesCount': string;
  'home.searchBtn': string;
  'home.searchPlaceholder': string;
  'home.availableCount': string;
  'home.howItWorks': string;
  'home.howHeading': string;
  'home.step1Title': string;
  'home.step1Desc': string;
  'home.step2Title': string;
  'home.step2Desc': string;
  'home.step3Title': string;
  'home.step3Desc': string;
  'home.forCustomersTitle': string;
  'home.forCustomersDesc': string;
  'home.postJobBtn': string;
  'home.forWorkersTitle': string;
  'home.forWorkersDesc': string;
  'home.registerWorkerBtn': string;

  // Professions
  'prof.electrician': string;
  'prof.plumber': string;
  'prof.painter': string;
  'prof.carpenter': string;
  'prof.decorator': string;
  'prof.household_helper': string;

  // Worker Discovery & Jobs
  'findWork.title': string;
  'findWork.subtitle': string;
  'findWork.voiceLabel': string;
  'findWork.extractBtn': string;
  'findWork.confirmTitle': string;
  'findWork.showMatchesBtn': string;
  'findWork.allCategories': string;
  'findWork.sortMatch': string;
  'findWork.acceptJob': string;
  'findWork.notInterested': string;
  'findWork.jobAccepted': string;
  'findWork.openBookings': string;
  'findWork.noJobs': string;
  'findWork.jobsFoundTts': string;

  // Customer Hire & Job Posting
  'hire.title': string;
  'hire.subtitle': string;
  'hire.directoryTab': string;
  'hire.jobsTab': string;
  'hire.allTrades': string;
  'hire.filters': string;
  'hire.available': string;
  'hire.busy': string;
  'hire.unavailable': string;
  'hire.noWorkers': string;
  'hire.viewMatches': string;
  'hire.selectWorker': string;

  'postJob.titleSpeak': string;
  'postJob.titleConfirm': string;
  'postJob.titlePreview': string;
  'postJob.speakLabel': string;
  'postJob.extractBtn': string;
  'postJob.manualLink': string;
  'postJob.fieldTitle': string;
  'postJob.fieldCategory': string;
  'postJob.fieldDescription': string;
  'postJob.fieldLocation': string;
  'postJob.fieldDate': string;
  'postJob.fieldBudget': string;
  'postJob.fieldMaterials': string;
  'postJob.fieldRequirements': string;
  'postJob.previewBtn': string;
  'postJob.publishBtn': string;
  'postJob.publishedTitle': string;
  'postJob.publishedTts': string;

  // Bookings
  'bookings.title': string;
  'bookings.subtitle': string;
  'bookings.active': string;
  'bookings.completed': string;
  'bookings.acceptBtn': string;
  'bookings.declineBtn': string;
  'bookings.agreeScopeBtn': string;
  'bookings.confirmBtn': string;
  'bookings.startWorkBtn': string;
  'bookings.completeWorkBtn': string;
  'bookings.rateBtn': string;
  'bookings.confirmedTts': string;
  'bookings.noBookings': string;

  // Profile & Settings
  'profile.chooseRole': string;
  'profile.workerCardTitle': string;
  'profile.customerCardTitle': string;
  'profile.workerDashboard': string;
  'profile.customerDashboard': string;
  'profile.languageSettings': string;
  'profile.switchAccount': string;
  'profile.resetDemo': string;

  // Voice Controls & Errors
  'voice.tapToSpeak': string;
  'voice.listening': string;
  'voice.stopListening': string;
  'voice.retry': string;
  'voice.typeFallback': string;
  'voice.switchToMic': string;
  'voice.permissionDenied': string;
  'voice.noMic': string;
  'voice.noSpeech': string;
  'voice.unsupported': string;
  'voice.langUnsupported': string;

  // First-Visit Voice Onboarding
  'onboard.welcomeTitle': string;
  'onboard.welcomeSubtitle': string;
  'onboard.voiceAskLang': string;
  'onboard.detectedLangPrompt': string;
  'onboard.moreLanguages': string;
  'onboard.skipToHome': string;
  'onboard.stepProgress': string;
  'onboard.speakAnswer': string;
  'onboard.typeAnswer': string;
  'onboard.nextStep': string;
  'onboard.roleQuestion': string;
  'onboard.roleWorker': string;
  'onboard.roleWorkerDesc': string;
  'onboard.roleCustomer': string;
  'onboard.roleCustomerDesc': string;
  'onboard.askName': string;
  'onboard.askPhone': string;
  'onboard.askTrade': string;
  'onboard.askLocality': string;
  'onboard.askExperience': string;
  'onboard.askWage': string;
  'onboard.askAvailability': string;
  'onboard.askCustomerNote': string;
  'onboard.reviewTitle': string;
  'onboard.reviewSubtitle': string;
  'onboard.confirmAndSave': string;
  'onboard.skipOptional': string;

  // Common
  'common.back': string;
  'common.cancel': string;
  'common.save': string;
  'common.edit': string;
  'common.confirm': string;
  'common.close': string;
  'common.perDay': string;
  'common.yearsExp': string;
  'common.demoBadge': string;
  'common.footerNotice': string;
}

export type TranslationKey = keyof TranslationDictionary;
