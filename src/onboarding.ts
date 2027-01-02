import type { AgentId, Group, OnboardingState, PersonalProfile, ProfileChangeProposal, ProfileConsentRecord, ProfileFact, ProfileRetentionPolicy, ProfileSource, ProfileAuditEvent, ProfileAuditAction } from "./types";

export type OnboardingLanguage = "en" | "ml" | "hi" | "ta";
export type OnboardingSource = "user_voice" | "user_text";
export type ConsentKey = "health" | "finance" | "relationships";

export const ONBOARDING_AGENT_IDS: AgentId[] = [
  "routine", "study", "career", "health", "medication", "diet", "sleep", "wellness", "skincare",
  "activity", "finance", "relationships", "spiritual", "digital", "market", "documents", "privacy",
];

const COPY: Record<OnboardingLanguage, {
  consent: string;
  confirmation: string;
  sensitive: Record<ConsentKey, string>;
}> = {
  en: {
    consent: "Before our conversation begins, may I ask a few optional questions, one at a time, to understand how Life-OS can help you? You can skip any question or stop whenever you like. Shall we begin?",
    confirmation: "I heard that you would like me to call you {value}. Is that correct? Please say yes or no.",
    sensitive: {
      health: "Would you like to share optional health or wellbeing context so the relevant Life-OS assistants can personalise their support? You do not need to share a diagnosis or anything you would rather keep private.",
      finance: "Would you like to share optional financial goals or budgeting context for Finance & Budget? You should never share passwords, OTPs, card details or banking credentials.",
      relationships: "Would you like to share optional information about important personal responsibilities or relationships so Life-OS can take them into account?",
    },
  },
  ml: {
    consent: "നമ്മുടെ സംഭാഷണം തുടങ്ങുന്നതിന് മുമ്പ്, Life-OS നിങ്ങളെ എങ്ങനെ സഹായിക്കാമെന്ന് മനസ്സിലാക്കാൻ കുറച്ച് ഐച്ഛിക ചോദ്യങ്ങൾ ഓരോന്നായി ചോദിക്കട്ടേ? ഏത് ചോദ്യവും ഒഴിവാക്കാം; എപ്പോൾ വേണമെങ്കിലും നിർത്താം. തുടങ്ങട്ടേ?",
    confirmation: "നിങ്ങളെ {value} എന്ന് വിളിക്കണമെന്നാണ് നിങ്ങൾ പറഞ്ഞത്. അത് ശരിയാണോ? അതെ അല്ലെങ്കിൽ ഇല്ല എന്ന് പറയുക.",
    sensitive: {
      health: "ആരോഗ്യവും ക്ഷേമവുമായി ബന്ധപ്പെട്ട ഐച്ഛിക വിവരങ്ങൾ പങ്കിടാൻ നിങ്ങൾക്ക് താൽപര്യമുണ്ടോ? ഇതിലൂടെ ബന്ധപ്പെട്ട Life-OS സഹായികൾക്ക് പിന്തുണ വ്യക്തിഗതമാക്കാം. രോഗനിർണയമോ സ്വകാര്യമായി സൂക്ഷിക്കേണ്ട വിവരങ്ങളോ പങ്കിടേണ്ടതില്ല.",
      finance: "ഫിനാൻസ് സഹായത്തിനായി ഐച്ഛിക സാമ്പത്തിക ലക്ഷ്യങ്ങളോ ബജറ്റ് വിവരങ്ങളോ പങ്കിടാൻ താൽപര്യമുണ്ടോ? പാസ്‌വേഡ്, OTP, കാർഡ് വിവരങ്ങൾ, ബാങ്കിംഗ് രഹസ്യവിവരങ്ങൾ ഒരിക്കലും പങ്കിടരുത്.",
      relationships: "പ്രധാനപ്പെട്ട വ്യക്തിഗത ഉത്തരവാദിത്തങ്ങളെയോ ബന്ധങ്ങളെയോ കുറിച്ചുള്ള ഐച്ഛിക വിവരങ്ങൾ Life-OS പരിഗണിക്കാനായി പങ്കിടാൻ താൽപര്യമുണ്ടോ?",
    },
  },
  hi: {
    consent: "हमारी बातचीत शुरू होने से पहले, क्या मैं Life-OS को आपकी बेहतर सहायता करने में मदद के लिए कुछ वैकल्पिक प्रश्न एक-एक करके पूछ सकता हूँ? आप कोई भी प्रश्न छोड़ सकते हैं या कभी भी रुक सकते हैं। क्या हम शुरू करें?",
    confirmation: "मैंने सुना कि आप चाहते हैं कि मैं आपको {value} कहकर बुलाऊँ। क्या यह सही है? कृपया हाँ या नहीं कहें।",
    sensitive: {
      health: "क्या आप वैकल्पिक स्वास्थ्य या कल्याण से जुड़ी जानकारी साझा करना चाहेंगे, ताकि संबंधित Life-OS सहायक अपनी मदद को आपके अनुसार बना सकें? निदान या ऐसी कोई जानकारी साझा करना ज़रूरी नहीं है जिसे आप निजी रखना चाहते हैं।",
      finance: "क्या आप Finance & Budget के लिए वैकल्पिक वित्तीय लक्ष्य या बजट-संबंधी जानकारी साझा करना चाहेंगे? पासवर्ड, OTP, कार्ड विवरण या बैंकिंग प्रमाण-पत्र कभी साझा न करें।",
      relationships: "क्या आप महत्वपूर्ण व्यक्तिगत ज़िम्मेदारियों या रिश्तों के बारे में वैकल्पिक जानकारी साझा करना चाहेंगे, ताकि Life-OS उन्हें ध्यान में रख सके?",
    },
  },
  ta: {
    consent: "நமது உரையாடல் தொடங்குவதற்கு முன், Life-OS உங்களுக்கு எவ்வாறு உதவலாம் என்பதைப் புரிந்துகொள்ள சில விருப்பக் கேள்விகளை ஒவ்வொன்றாகக் கேட்கலாமா? எந்தக் கேள்வியையும் தவிர்க்கலாம்; எப்போது வேண்டுமானாலும் நிறுத்தலாம். தொடங்கலாமா?",
    confirmation: "உங்களை {value} என்று அழைக்க வேண்டும் என்று நீங்கள் சொன்னதாகக் கேட்டேன். அது சரிதானா? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.",
    sensitive: {
      health: "தொடர்புடைய Life-OS உதவியாளர்கள் ஆதரவைத் தனிப்பயனாக்க, விருப்பப்பட்டால் உடல்நலம் அல்லது நலவாழ்வு தொடர்பான தகவலைப் பகிர விரும்புகிறீர்களா? நோயறிதல் அல்லது தனிப்பட்டதாக வைத்திருக்க விரும்பும் தகவலைப் பகிர வேண்டியதில்லை.",
      finance: "Finance & Budget உதவிக்காக விருப்பப்பட்டால் நிதி இலக்குகள் அல்லது பட்ஜெட் தொடர்பான தகவலைப் பகிர விரும்புகிறீர்களா? கடவுச்சொற்கள், OTP, அட்டை விவரங்கள் அல்லது வங்கி உள்நுழைவு விவரங்களை ஒருபோதும் பகிர வேண்டாம்.",
      relationships: "முக்கியமான தனிப்பட்ட பொறுப்புகள் அல்லது உறவுகள் குறித்து விருப்பப்பட்ட தகவலைப் பகிர விரும்புகிறீர்களா? அதை Life-OS கருத்தில் கொள்ளும்.",
    },
  },
};

type Question = {
  id: string;
  field: string;
  agentId?: AgentId;
  consentKey?: ConsentKey;
  sensitive?: boolean;
  prompt: Record<OnboardingLanguage, string>;
};

export function getOnboardingConsentPrompt(language: OnboardingLanguage): string {
  return COPY[language].consent;
}

const q = (id: string, field: string, en: string, ml: string, hi: string, ta: string, extra: Partial<Question> = {}): Question => ({
  id, field,
  prompt: { en, ml, hi, ta },
  ...extra,
});

export const CORE_ONBOARDING_QUESTIONS: Question[] = [
  q("preferred-name", "preferredName", "What would you like me to call you?", "ഞാൻ നിങ്ങളെ ഏത് പേരിലാണ് വിളിക്കേണ്ടത്?", "मैं आपको किस नाम से बुलाऊँ?", "நான் உங்களை எந்தப் பெயரில் அழைக்க வேண்டும்?"),
  q("preferred-language", "preferredLanguage", "Which language should I use for our conversations: English, Malayalam, Hindi, or Tamil?", "നമ്മുടെ സംഭാഷണങ്ങൾക്ക് ഏത് ഭാഷയാണ് ഉപയോഗിക്കേണ്ടത്: ഇംഗ്ലീഷ്, മലയാളം, ഹിന്ദി, അല്ലെങ്കിൽ തമിഴ്?", "हमारी बातचीत के लिए कौन-सी भाषा इस्तेमाल करूँ: अंग्रेज़ी, मलयालम, हिंदी या तमिल?", "நமது உரையாடல்களுக்கு எந்த மொழியைப் பயன்படுத்த வேண்டும்: ஆங்கிலம், மலையாளம், இந்தி அல்லது தமிழ்?"),
  q("location", "location", "Which city and state or country are you currently based in? You can skip this.", "നിങ്ങൾ ഇപ്പോൾ ഏത് നഗരത്തിലും സംസ്ഥാനത്തോ രാജ്യത്തോ ആണ് താമസിക്കുന്നത്? ഇത് ഒഴിവാക്കാം.", "आप अभी किस शहर और राज्य या देश में रहते हैं? आप इसे छोड़ सकते हैं।", "நீங்கள் தற்போது எந்த நகரம் மற்றும் மாநிலம் அல்லது நாட்டில் வசிக்கிறீர்கள்? இதைத் தவிர்க்கலாம்."),
  q("study-work", "currentStudyWork", "What are you currently studying or working on?", "നിങ്ങൾ ഇപ്പോൾ എന്താണ് പഠിക്കുന്നത് അല്ലെങ്കിൽ ഏത് ജോലിയിലാണ്?", "आप अभी क्या पढ़ रहे हैं या किस काम में लगे हैं?", "நீங்கள் தற்போது என்ன படிக்கிறீர்கள் அல்லது எந்த வேலையில் ஈடுபட்டுள்ளீர்கள்?"),
  q("goals", "goals", "What are the two or three things you most want to make progress on?", "നിങ്ങൾ ഏറ്റവും കൂടുതൽ പുരോഗതി നേടാൻ ആഗ്രഹിക്കുന്ന രണ്ട് അല്ലെങ്കിൽ മൂന്ന് കാര്യങ്ങൾ ഏതൊക്കെയാണ്?", "वे दो या तीन चीज़ें कौन-सी हैं जिनमें आप सबसे अधिक प्रगति करना चाहते हैं?", "நீங்கள் அதிக முன்னேற்றம் காண விரும்பும் இரண்டு அல்லது மூன்று விஷயங்கள் எவை?"),
  q("daily-routine", "routine", "What regular responsibilities or daily routines should I keep in mind?", "ഞാൻ ശ്രദ്ധയിൽ വയ്ക്കേണ്ട പതിവ് ഉത്തരവാദിത്തങ്ങളോ ദൈനംദിന ക്രമങ്ങളോ എന്തൊക്കെയാണ്?", "मुझे किन नियमित ज़िम्मेदारियों या दैनिक दिनचर्याओं का ध्यान रखना चाहिए?", "நான் கவனத்தில் கொள்ள வேண்டிய வழக்கமான பொறுப்புகள் அல்லது தினசரி நடைமுறைகள் என்ன?"),
  q("interests", "interests", "What subjects, activities or interests would you like me to know about?", "നിങ്ങളുടെ താൽപര്യമുള്ള വിഷയങ്ങളോ പ്രവർത്തനങ്ങളോ ഏതൊക്കെയാണ്?", "आप किन विषयों, गतिविधियों या रुचियों के बारे में मुझे बताना चाहेंगे?", "உங்கள் ஆர்வமுள்ள தலைப்புகள், செயல்பாடுகள் அல்லது விருப்பங்கள் என்ன?"),
  q("personalise-areas", "supportAreas", "Which areas should I personalise first? You can name any: planning, study, career, health, medication, diet, sleep, wellbeing, skincare, activity, finance, relationships, spiritual, research, digital wellbeing, documents, or privacy. You can also say all.", "ആദ്യം ഏത് മേഖലകളിലാണ് സഹായം വ്യക്തിഗതമാക്കേണ്ടത്? ആസൂത്രണം, പഠനം, കരിയർ, ആരോഗ്യം, മരുന്ന്, ഭക്ഷണം, ഉറക്കം, ക്ഷേമം, ചർമ്മപരിപാലനം, പ്രവർത്തനം, ധനകാര്യം, ബന്ധങ്ങൾ, ആത്മീയത, ഗവേഷണം, ഡിജിറ്റൽ ക്ഷേമം, രേഖകൾ, അല്ലെങ്കിൽ സ്വകാര്യത എന്നിവയിൽ ഏതെങ്കിലും പറയാം. എല്ലാം എന്നും പറയാം.", "मैं पहले किन क्षेत्रों में सहायता को आपके अनुसार बनाऊँ? आप योजना, पढ़ाई, करियर, स्वास्थ्य, दवा, भोजन, नींद, कल्याण, त्वचा-देखभाल, गतिविधि, वित्त, रिश्ते, आध्यात्मिकता, शोध, डिजिटल वेलबीइंग, दस्तावेज़ या गोपनीयता कह सकते हैं। आप सब भी कह सकते हैं।", "முதலில் எந்தப் பகுதிகளில் உதவியைத் தனிப்பயனாக்க வேண்டும்? திட்டமிடல், படிப்பு, தொழில், உடல்நலம், மருந்து, உணவு, தூக்கம், நலவாழ்வு, தோல் பராமரிப்பு, செயல்பாடு, நிதி, உறவுகள், ஆன்மிகம், ஆராய்ச்சி, டிஜிட்டல் நலவாழ்வு, ஆவணங்கள் அல்லது தனியுரிமை என்று சொல்லலாம். அனைத்தும் என்றும் சொல்லலாம்."),
];

export const AGENT_ONBOARDING_QUESTIONS: Question[] = [
  q("agent-routine", "commitments", "Beyond your general routine, which recurring commitments, deadlines or reminders should Routine & Planner track?", "Routine & Planner പരിഗണിക്കേണ്ട ദൈനംദിന ഉത്തരവാദിത്തങ്ങളോ പതിവുകളോ എന്തൊക്കെയാണ്?", "Routine & Planner को किन दैनिक ज़िम्मेदारियों या नियमित कामों का ध्यान रखना चाहिए?", "Routine & Planner கவனத்தில் கொள்ள வேண்டிய தினசரி பொறுப்புகள் அல்லது வழக்கமான பணிகள் என்ன?", { agentId: "routine" }),
  q("agent-study", "education", "Which subjects, upcoming exams or learning preferences should Study & Assignments focus on beyond what you have already told me?", "Study & Assignments സഹായിക്കേണ്ട കോഴ്‌സ്, വിദ്യാഭ്യാസ സ്ഥാപനം, വിഷയങ്ങൾ, പരീക്ഷാ ലക്ഷ്യങ്ങൾ എന്നിവ എന്തൊക്കെയാണ്?", "Study & Assignments को किस कोर्स, संस्थान, विषय या परीक्षा लक्ष्य में मदद करनी चाहिए?", "Study & Assignments எந்தப் பாடநெறி, கல்வி நிறுவனம், பாடங்கள் அல்லது தேர்வு இலக்குகளில் உதவ வேண்டும்?", { agentId: "study" }),
  q("agent-career", "careerDirection", "What career direction, skills or experience are you working toward?", "നിങ്ങൾ ലക്ഷ്യമിടുന്ന തൊഴിൽ മേഖല, കഴിവുകൾ, അല്ലെങ്കിൽ അനുഭവം എന്താണ്?", "आप किस करियर दिशा, कौशल या अनुभव की ओर बढ़ रहे हैं?", "நீங்கள் நோக்கமாகக் கொண்டுள்ள தொழில் திசை, திறன்கள் அல்லது அனுபவம் என்ன?", { agentId: "career" }),
  q("agent-health", "healthContext", "What health or accessibility context, if any, would you like Health & Fitness to consider? Share only what is useful to you.", "Health & Fitness പരിഗണിക്കേണ്ട ആരോഗ്യ അല്ലെങ്കിൽ സൗകര്യവുമായി ബന്ധപ്പെട്ട വിവരങ്ങൾ എന്തെങ്കിലും ഉണ്ടോ? നിങ്ങൾക്ക് പ്രയോജനകരമെന്ന് തോന്നുന്നതു മാത്രം പങ്കിടുക.", "Health & Fitness को किन स्वास्थ्य या सुविधा-संबंधी बातों का ध्यान रखना चाहिए? केवल वही साझा करें जो आपके लिए उपयोगी हो।", "Health & Fitness கவனத்தில் கொள்ள வேண்டிய உடல்நலம் அல்லது அணுகல்திறன் தொடர்பான தகவல் ஏதேனும் உள்ளதா? உங்களுக்கு பயனுள்ளதாக இருப்பதை மட்டும் பகிருங்கள்.", { agentId: "health", consentKey: "health", sensitive: true }),
  q("agent-medication", "medicationSupport", "Would you like help with medication reminders or tracking? Describe only the reminder support you need; never share account credentials.", "മരുന്ന് ഓർമ്മപ്പെടുത്തലുകളിലോ ട്രാക്കിംഗിലോ സഹായം വേണമോ? ആവശ്യമായ ഓർമ്മപ്പെടുത്തൽ സഹായം മാത്രം വിവരിക്കുക.", "क्या आपको दवा रिमाइंडर या ट्रैकिंग में मदद चाहिए? केवल आवश्यक रिमाइंडर सहायता बताएँ।", "மருந்து நினைவூட்டல் அல்லது கண்காணிப்பில் உதவி வேண்டுமா? தேவையான நினைவூட்டல் உதவியை மட்டும் விவரிக்கவும்.", { agentId: "medication", consentKey: "health", sensitive: true }),
  q("agent-diet", "dietPreferences", "Are there food preferences or dietary restrictions you want Diet & Nutrition to consider?", "Diet & Nutrition പരിഗണിക്കേണ്ട ഭക്ഷണ ഇഷ്ടങ്ങളോ ഭക്ഷണ നിയന്ത്രണങ്ങളോ ഉണ്ടോ?", "Diet & Nutrition को किन खाद्य पसंदों या आहार प्रतिबंधों का ध्यान रखना चाहिए?", "Diet & Nutrition கவனத்தில் கொள்ள வேண்டிய உணவு விருப்பங்கள் அல்லது உணவுக் கட்டுப்பாடுகள் உள்ளனவா?", { agentId: "diet", consentKey: "health", sensitive: true }),
  q("agent-sleep", "sleepSchedule", "What are your usual wake-up and sleep times, if you would like Sleep Intelligence to consider them?", "Sleep Intelligence പരിഗണിക്കാനായി നിങ്ങളുടെ സാധാരണ ഉണരുന്ന സമയവും ഉറങ്ങുന്ന സമയവും എന്താണ്?", "यदि आप चाहें, तो Sleep Intelligence के लिए आपका सामान्य जागने और सोने का समय क्या है?", "Sleep Intelligence கருத்தில் கொள்ள வேண்டுமெனில், உங்கள் வழக்கமான விழிப்பு மற்றும் உறக்க நேரங்கள் என்ன?", { agentId: "sleep", consentKey: "health", sensitive: true }),
  q("agent-wellness", "wellbeingContext", "Is there any wellbeing context or support preference you would like Mental Wellness to consider?", "Mental Wellness പരിഗണിക്കേണ്ട ക്ഷേമവുമായി ബന്ധപ്പെട്ട വിവരങ്ങളോ പിന്തുണാ ഇഷ്ടങ്ങളോ ഉണ്ടോ?", "क्या कोई कल्याण-संबंधी जानकारी या सहायता-पसंद है जिसे Mental Wellness ध्यान में रखे?", "Mental Wellness கவனத்தில் கொள்ள வேண்டிய நலவாழ்வு தகவல் அல்லது ஆதரவு விருப்பம் ஏதேனும் உள்ளதா?", { agentId: "wellness", consentKey: "health", sensitive: true }),
  q("agent-skincare", "skincareContext", "Are there skincare preferences or concerns you want Skin Care to consider?", "Skin Care പരിഗണിക്കേണ്ട ചർമ്മപരിപാലന ഇഷ്ടങ്ങളോ ആശങ്കകളോ ഉണ്ടോ?", "Skin Care को किन त्वचा-देखभाल पसंदों या चिंताओं का ध्यान रखना चाहिए?", "Skin Care கவனத்தில் கொள்ள வேண்டிய தோல் பராமரிப்பு விருப்பங்கள் அல்லது கவலைகள் உள்ளனவா?", { agentId: "skincare", consentKey: "health", sensitive: true }),
  q("agent-activity", "activityPreferences", "Which activities or movement goals would you like Daily Activities Coach to help with?", "Daily Activities Coach സഹായിക്കേണ്ട പ്രവർത്തനങ്ങളോ വ്യായാമ ലക്ഷ്യങ്ങളോ എന്തൊക്കെയാണ്?", "Daily Activities Coach किन गतिविधियों या शारीरिक गतिविधि लक्ष्यों में मदद करे?", "Daily Activities Coach எந்தச் செயல்பாடுகள் அல்லது இயக்க இலக்குகளில் உதவ வேண்டும்?", { agentId: "activity", consentKey: "health", sensitive: true }),
  q("agent-finance", "financialGoals", "What budgeting, saving or money-management goal would you like Finance & Budget to help with? Do not share account details.", "Finance & Budget സഹായിക്കേണ്ട ബജറ്റ്, സമ്പാദ്യം, അല്ലെങ്കിൽ പണം കൈകാര്യം ചെയ്യൽ ലക്ഷ്യം എന്താണ്? അക്കൗണ്ട് വിവരങ്ങൾ പങ്കിടരുത്.", "Finance & Budget को बजट, बचत या धन-प्रबंधन के किस लक्ष्य में मदद करनी चाहिए? खाते का विवरण साझा न करें।", "Finance & Budget எந்த பட்ஜெட், சேமிப்பு அல்லது பண மேலாண்மை இலக்கில் உதவ வேண்டும்? கணக்கு விவரங்களைப் பகிர வேண்டாம்.", { agentId: "finance", consentKey: "finance", sensitive: true }),
  q("agent-relationships", "personalResponsibilities", "Are there important personal responsibilities or relationship commitments you would like me to keep in mind?", "ഞാൻ ശ്രദ്ധയിൽ വയ്ക്കേണ്ട പ്രധാനപ്പെട്ട വ്യക്തിഗത ഉത്തരവാദിത്തങ്ങളോ ബന്ധങ്ങളുമായി ബന്ധപ്പെട്ട കാര്യങ്ങളോ ഉണ്ടോ?", "क्या ऐसी महत्वपूर्ण व्यक्तिगत ज़िम्मेदारियाँ या रिश्तों से जुड़े दायित्व हैं जिन्हें मुझे ध्यान में रखना चाहिए?", "நான் கவனத்தில் கொள்ள வேண்டிய முக்கியமான தனிப்பட்ட பொறுப்புகள் அல்லது உறவு தொடர்பான கடமைகள் உள்ளனவா?", { agentId: "relationships", consentKey: "relationships", sensitive: true }),
  q("agent-spiritual", "spiritualPreferences", "Would you like Spiritual Growth to support a spiritual routine, reading plan or personal faith goal?", "ആത്മീയ ദിനചര്യ, വായനാപദ്ധതി, അല്ലെങ്കിൽ വിശ്വാസവുമായി ബന്ധപ്പെട്ട ലക്ഷ്യം എന്നിവയിൽ Spiritual Growth സഹായിക്കണോ?", "क्या आप चाहते हैं कि Spiritual Growth किसी आध्यात्मिक दिनचर्या, पठन योजना या व्यक्तिगत आस्था लक्ष्य में मदद करे?", "Spiritual Growth ஆன்மிக நடைமுறை, வாசிப்பு திட்டம் அல்லது தனிப்பட்ட விசுவாச இலக்கில் உதவ வேண்டுமா?", { agentId: "spiritual" }),
  q("agent-market", "researchInterests", "Which topics, industries or questions would you like Market Research to follow?", "Market Research പിന്തുടരേണ്ട വിഷയങ്ങൾ, വ്യവസായങ്ങൾ, അല്ലെങ്കിൽ ചോദ്യങ്ങൾ ഏതൊക്കെയാണ്?", "Market Research को किन विषयों, उद्योगों या प्रश्नों पर नज़र रखनी चाहिए?", "Market Research பின்தொடர வேண்டிய தலைப்புகள், தொழில்துறைகள் அல்லது கேள்விகள் எவை?", { agentId: "market" }),
  q("agent-digital", "digitalPreferences", "Which digital habits or social platforms should Digital Wellbeing consider?", "Digital Wellbeing പരിഗണിക്കേണ്ട ഡിജിറ്റൽ ശീലങ്ങളോ സോഷ്യൽ പ്ലാറ്റ്‌ഫോമുകളോ ഏതൊക്കെയാണ്?", "Digital Wellbeing को किन डिजिटल आदतों या सोशल प्लेटफ़ॉर्म का ध्यान रखना चाहिए?", "Digital Wellbeing கவனத்தில் கொள்ள வேண்டிய டிஜிட்டல் பழக்கங்கள் அல்லது சமூக தளங்கள் எவை?", { agentId: "digital" }),
  q("agent-documents", "documentWorkflow", "What kinds of documents or information do you regularly need help organising?", "ക്രമീകരിക്കാൻ സഹായം ആവശ്യമുള്ള രേഖകളോ വിവരങ്ങളോ ഏതൊക്കെയാണ്?", "आपको किस तरह के दस्तावेज़ या जानकारी व्यवस्थित करने में नियमित मदद चाहिए?", "ஒழுங்குபடுத்துவதற்கு உங்களுக்கு அடிக்கடி உதவி தேவைப்படும் ஆவணங்கள் அல்லது தகவல்கள் எவை?", { agentId: "documents" }),
  q("agent-privacy", "memoryPreferences", "How would you like Life-OS to handle useful personal context: remember only clear preferences, ask before remembering, or keep memory minimal?", "പ്രയോജനകരമായ വ്യക്തിഗത വിവരങ്ങൾ Life-OS എങ്ങനെ കൈകാര്യം ചെയ്യണം: വ്യക്തമായ ഇഷ്ടങ്ങൾ മാത്രം ഓർക്കണോ, ഓർക്കുന്നതിന് മുമ്പ് ചോദിക്കണോ, അല്ലെങ്കിൽ ഓർമ്മകൾ പരമാവധി കുറയ്ക്കണോ?", "Life-OS उपयोगी व्यक्तिगत संदर्भ को कैसे संभाले: केवल स्पष्ट पसंद याद रखे, याद रखने से पहले पूछे, या याददाश्त न्यूनतम रखे?", "பயனுள்ள தனிப்பட்ட தகவல்களை Life-OS எவ்வாறு கையாள வேண்டும்: தெளிவான விருப்பங்களை மட்டும் நினைவில் வைக்கவா, நினைவில் வைப்பதற்கு முன் கேட்கவா, அல்லது நினைவகத்தை மிகக் குறைவாக வைத்திருக்கவா?", { agentId: "privacy" }),
];

const CONSENT_IDS: Record<ConsentKey, string> = { health: "consent-health", finance: "consent-finance", relationships: "consent-relationships" };

export const createInitialOnboardingState = (): OnboardingState => ({
  status: "not_started", consent: "unknown", mode: "initial", askedQuestionIds: [], completedQuestionIds: [], skippedQuestionIds: [],
});

export const PROFILE_AGENT_GROUPS: Record<AgentId, Group[]> = {
  routine: ["tasks"], study: ["study", "tasks"], career: ["study", "personal"], health: ["health"],
  medication: ["health"], diet: ["health"], sleep: ["health"], wellness: ["health"],
  finance: ["money"], relationships: ["personal", "tasks"], skincare: ["health"],
  activity: ["health", "tasks"], spiritual: ["personal"], digital: ["tasks"],
  market: ["money"], documents: ["documents"], privacy: ["personal"],
};
const CONSENT_PURPOSES: Record<ConsentKey, string> = {
  health: "Collect optional health or accessibility context only for Health & Wellbeing support.",
  finance: "Collect optional financial goals or budgeting context only for Finance support.",
  relationships: "Collect optional personal responsibilities or relationship context only for relevant Personal support.",
};
const consentRecord = (status: ProfileConsentRecord["status"], purpose: string, updatedAt = new Date().toISOString()): ProfileConsentRecord => ({ status, purpose, updatedAt, decidedAt: status === "granted" || status === "denied" || status === "revoked" ? updatedAt : undefined });

export type ProfileAuditInput = { action: ProfileAuditAction; field?: string; agentId?: AgentId; source?: ProfileSource; actor?: ProfileAuditEvent["actor"]; detail?: string };

/** Append value-free audit metadata. Never put profile content or credentials in this trail. */
export function recordProfileAudit(profile: PersonalProfile, input: ProfileAuditInput, at = new Date().toISOString()): PersonalProfile {
  const row: ProfileAuditEvent = {
    id: `profile-audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    action: input.action,
    field: input.field?.slice(0, 100),
    agentId: input.agentId,
    source: input.source,
    actor: input.actor || "user",
    at,
    detail: input.detail?.slice(0, 180),
  };
  return { ...profile, auditTrail: [...(profile.auditTrail || []), row].slice(-200) };
}

export function getStaleProfileFacts(profile: PersonalProfile, reviewAfterDays = 180, now = Date.now()): Array<{ field: string; agentId?: AgentId; ageDays: number; fact: ProfileFact }> {
  const threshold = Math.max(30, Math.min(730, reviewAfterDays));
  const entries: Array<{ field: string; agentId?: AgentId; ageDays: number; fact: ProfileFact }> = [];
  const add = (field: string, fact: ProfileFact, agentId?: AgentId) => {
    if (fact.confirmationStatus !== "confirmed") return;
    const stamp = fact.lastReviewedAt || fact.confirmedAt || fact.updatedAt || fact.createdAt;
    const parsed = Date.parse(stamp || "");
    if (!Number.isFinite(parsed)) return;
    const ageDays = Math.floor((now - parsed) / 86400000);
    if (ageDays >= threshold) entries.push({ field, agentId, ageDays, fact });
  };
  for (const [field, fact] of Object.entries(profile.facts)) add(field, fact);
  for (const [agentId, rows] of Object.entries(profile.agentProfiles)) {
    for (const [field, fact] of Object.entries(rows || {})) add(field, fact, agentId as AgentId);
  }
  return entries.sort((a, b) => b.ageDays - a.ageDays);
}

export function isProfileChangeStale(profile: PersonalProfile, proposal: ProfileChangeProposal): boolean {
  if (Number.isFinite(Date.parse(proposal.expiresAt)) && Date.parse(proposal.expiresAt) <= Date.now()) return true;
  const current = proposal.agentId ? profile.agentProfiles[proposal.agentId]?.[proposal.field] : profile.facts[proposal.field];
  if (proposal.baseRevision !== undefined && current?.revision !== proposal.baseRevision) return true;
  return !!proposal.baseUpdatedAt && current?.updatedAt !== proposal.baseUpdatedAt;
}

export function deleteProfileFact(profile: PersonalProfile, field: string, agentId?: AgentId): PersonalProfile {
  if (agentId) {
    const rows = { ...(profile.agentProfiles[agentId] || {}) };
    if (!rows[field]) return profile;
    delete rows[field];
    const agentProfiles = { ...profile.agentProfiles };
    if (Object.keys(rows).length) agentProfiles[agentId] = rows; else delete agentProfiles[agentId];
    return recordProfileAudit({ ...profile, agentProfiles }, { action: "fact_deleted", field, agentId, detail: "A profile detail was deleted; its value is not retained in audit history." });
  }
  if (!profile.facts[field]) return profile;
  const facts = { ...profile.facts };
  delete facts[field];
  return recordProfileAudit({ ...profile, facts }, { action: "fact_deleted", field, detail: "A profile detail was deleted; its value is not retained in audit history." });
}

export function reviewProfileFact(profile: PersonalProfile, field: string, agentId?: AgentId, now = new Date().toISOString()): PersonalProfile {
  if (agentId) {
    const rows = { ...(profile.agentProfiles[agentId] || {}) };
    const fact = rows[field];
    if (!fact) return profile;
    rows[field] = { ...fact, lastReviewedAt: now };
    return recordProfileAudit({ ...profile, agentProfiles: { ...profile.agentProfiles, [agentId]: rows } }, { action: "fact_reviewed", field, agentId, detail: "The user reviewed this profile detail." }, now);
  }
  const fact = profile.facts[field];
  if (!fact) return profile;
  return recordProfileAudit({ ...profile, facts: { ...profile.facts, [field]: { ...fact, lastReviewedAt: now } } }, { action: "fact_reviewed", field, detail: "The user reviewed this profile detail." }, now);
}

export const createInitialPersonalProfile = (): PersonalProfile => ({
  schemaVersion: 3, legacyMigrationComplete: false, facts: {}, agentProfiles: {}, selectedAgents: [],
  consents: { health: null, finance: null, relationships: null },
  consentRecords: {
    health: consentRecord("not_asked", CONSENT_PURPOSES.health),
    finance: consentRecord("not_asked", CONSENT_PURPOSES.finance),
    relationships: consentRecord("not_asked", CONSENT_PURPOSES.relationships),
  },
  consentHistory: { health: [], finance: [], relationships: [] },
  pendingChanges: [], auditTrail: [],
});

function isExpired(value: any): boolean {
  return value?.retentionPolicy === "session_only" || (value?.retentionPolicy === "expires" && typeof value.expiresAt === "string" && Number.isFinite(Date.parse(value.expiresAt)) && Date.parse(value.expiresAt) <= Date.now());
}

export function normaliseProfileFact(value: any, defaultAgentId?: AgentId): ProfileFact | null {
  if (!value || typeof value !== "object" || typeof value.value !== "string" || !value.value.trim() || isExpired(value)) return null;
  const source: ProfileSource = ["user_voice", "user_text", "authorised_integration", "legacy_import"].includes(value.source) ? value.source : "user_text";
  const confirmationStatus = value.confirmationStatus === "pending" || (source === "authorised_integration" && value.confirmationStatus !== "confirmed") ? "pending" : "confirmed";
  const sensitivity = value.sensitivity === "sensitive" ? "sensitive" : "normal";
  const consentKey = ["health", "finance", "relationships"].includes(value.consentKey) ? value.consentKey as ConsentKey : undefined;
  const suppliedAccess = value.access && typeof value.access === "object" ? value.access : {};
  const allowedAgents = Array.isArray(suppliedAccess.allowedAgents)
    ? [...new Set<AgentId>(suppliedAccess.allowedAgents.filter((id: unknown): id is AgentId => typeof id === "string" && ONBOARDING_AGENT_IDS.includes(id as AgentId)))]
    : (defaultAgentId ? [defaultAgentId] : []);
  const groupsFromAgents = allowedAgents.flatMap(id => PROFILE_AGENT_GROUPS[id] || []);
  const allowedGroups = Array.isArray(suppliedAccess.allowedGroups)
    ? [...new Set<Group>(suppliedAccess.allowedGroups.filter((group: unknown): group is Group => ["tasks", "study", "health", "money", "personal", "documents"].includes(String(group))))]
    : [...new Set(groupsFromAgents)];
  const requestedRetention = ["until_deleted", "expires", "session_only"].includes(value.retentionPolicy) ? value.retentionPolicy as ProfileRetentionPolicy : "until_deleted";
  const expiresAtValue = typeof value.expiresAt === "string" && Number.isFinite(Date.parse(value.expiresAt)) ? value.expiresAt : undefined;
  const retentionPolicy: ProfileRetentionPolicy = requestedRetention === "expires" && !expiresAtValue ? "until_deleted" : requestedRetention;
  const expiresAt = retentionPolicy === "expires" ? expiresAtValue : undefined;
  return {
    value: value.value.trim().slice(0, 1000), revision: Number.isSafeInteger(value.revision) && value.revision > 0 ? Math.min(1000000, value.revision) : 1, source, confirmationStatus, sensitivity, consentKey,
    createdAt: typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) ? value.createdAt : (typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)) ? value.updatedAt : new Date().toISOString()),
    updatedAt: typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)) ? value.updatedAt : new Date().toISOString(),
    confirmedAt: typeof value.confirmedAt === "string" && Number.isFinite(Date.parse(value.confirmedAt)) ? value.confirmedAt : undefined,
    lastReviewedAt: typeof value.lastReviewedAt === "string" && Number.isFinite(Date.parse(value.lastReviewedAt)) ? value.lastReviewedAt : undefined,
    retentionPolicy, expiresAt: retentionPolicy === "expires" ? expiresAt : undefined,
    access: {
      allowCentralBrain: suppliedAccess.allowCentralBrain !== false,
      allowedAgents,
      allowedGroups,
      // Legacy profile facts are local-only until the user explicitly enables remote use.
      // Integration-provided facts are untrusted until the user confirms them;
      // imported facts can never grant their own permission to leave the device.
      allowRemoteUse: source !== "authorised_integration" && suppliedAccess.allowRemoteUse === true,
      purpose: typeof suppliedAccess.purpose === "string" ? suppliedAccess.purpose.slice(0, 240) : undefined,
    },
  };
}

export function normalisePersonalProfile(raw: any): PersonalProfile {
  const facts: Record<string, ProfileFact> = {};
  for (const [key, value] of Object.entries(raw?.facts || {})) {
    const fact = normaliseProfileFact(value);
    if (fact) facts[String(key).slice(0, 80)] = fact;
  }
  const agentProfiles: PersonalProfile["agentProfiles"] = {};
  for (const id of ONBOARDING_AGENT_IDS) {
    const rows = raw?.agentProfiles?.[id];
    if (!rows || typeof rows !== "object") continue;
    const target: Record<string, ProfileFact> = {};
    for (const [key, value] of Object.entries(rows)) {
      const fact = normaliseProfileFact(value, id);
      if (fact) target[String(key).slice(0, 80)] = fact;
    }
    if (Object.keys(target).length) agentProfiles[id] = target;
  }
  const selectedAgents: AgentId[] = Array.isArray(raw?.selectedAgents) ? [...new Set<AgentId>(raw.selectedAgents.filter((id: unknown): id is AgentId => typeof id === "string" && ONBOARDING_AGENT_IDS.includes(id as AgentId)))] : [];
  const consents = raw?.consents || {};
  const consentRecords = {} as PersonalProfile["consentRecords"];
  for (const key of ["health", "finance", "relationships"] as ConsentKey[]) {
    const old = raw?.consentRecords?.[key];
    const status: ProfileConsentRecord["status"] = ["not_asked", "granted", "denied", "revoked"].includes(old?.status)
      ? old.status
      : typeof consents[key] === "boolean" ? (consents[key] ? "granted" : "denied") : "not_asked";
    consentRecords[key] = consentRecord(status, typeof old?.purpose === "string" ? old.purpose.slice(0, 240) : CONSENT_PURPOSES[key], typeof old?.updatedAt === "string" && Number.isFinite(Date.parse(old.updatedAt)) ? old.updatedAt : new Date().toISOString());
    if (typeof old?.decidedAt === "string" && Number.isFinite(Date.parse(old.decidedAt))) consentRecords[key].decidedAt = old.decidedAt;
  }
  const consentHistory = {} as PersonalProfile["consentHistory"];
  for (const key of ["health", "finance", "relationships"] as ConsentKey[]) {
    const historyRows = Array.isArray(raw?.consentHistory?.[key]) ? raw.consentHistory[key] : [];
    consentHistory[key] = historyRows.flatMap((event: any) => {
      if (!event || !["not_asked", "granted", "denied", "revoked"].includes(event.status)) return [];
      const decidedAt = typeof event.decidedAt === "string" && Number.isFinite(Date.parse(event.decidedAt)) ? event.decidedAt : undefined;
      if (!decidedAt) return [];
      return [{ status: event.status, purpose: typeof event.purpose === "string" ? event.purpose.slice(0, 240) : CONSENT_PURPOSES[key], decidedAt }];
    }).slice(-50);
    const current = consentRecords[key];
    if (current.status !== "not_asked" && current.decidedAt && !consentHistory[key].some(event => event.status === current.status && event.decidedAt === current.decidedAt)) {
      consentHistory[key] = [...consentHistory[key], { status: current.status, purpose: current.purpose, decidedAt: current.decidedAt }].slice(-50);
    }
  }
  const pendingChanges: ProfileChangeProposal[] = Array.isArray(raw?.pendingChanges) ? raw.pendingChanges.slice(0, 20).flatMap((row: any) => {
    if (!row || typeof row.field !== "string" || typeof row.value !== "string" || !isSafeProfileValue(row.value)) return [];
    // Only direct user proposals can be accepted. Integration and imported records
    // must first become a user-confirmed fact through the normal review flow.
    if (row.source !== "user_voice" && row.source !== "user_text") return [];
    const expiresAt = typeof row.expiresAt === "string" && Number.isFinite(Date.parse(row.expiresAt)) ? row.expiresAt : new Date(Date.now() + 30 * 86400000).toISOString();
    const createdAt = typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt)) ? row.createdAt : new Date().toISOString();
    return [{ id: typeof row.id === "string" ? row.id.slice(0, 100) : `profile-change-${Date.now()}`, field: row.field.slice(0, 80), agentId: ONBOARDING_AGENT_IDS.includes(row.agentId) ? row.agentId : undefined, value: row.value.trim().slice(0, 1000), source: row.source, createdAt, expiresAt, baseUpdatedAt: typeof row.baseUpdatedAt === "string" && Number.isFinite(Date.parse(row.baseUpdatedAt)) ? row.baseUpdatedAt : undefined, baseRevision: Number.isSafeInteger(row.baseRevision) && row.baseRevision > 0 ? Math.min(1000000, row.baseRevision) : undefined }];
  }) : [];
  const validAuditActions: ProfileAuditAction[] = ["fact_created", "fact_updated", "fact_reviewed", "fact_deleted", "change_proposed", "change_accepted", "change_rejected", "consent_granted", "consent_denied", "consent_revoked", "access_changed", "retention_changed", "onboarding_completed", "onboarding_paused", "profile_exported", "profile_deleted", "profile_conflict"];
  const auditTrail: ProfileAuditEvent[] = Array.isArray(raw?.auditTrail) ? raw.auditTrail.slice(-200).flatMap((row: any) => {
    if (!row || !validAuditActions.includes(row.action) || typeof row.at !== "string" || !Number.isFinite(Date.parse(row.at))) return [];
    return [{ id: typeof row.id === "string" ? row.id.slice(0, 100) : `profile-audit-${Date.parse(row.at)}`, action: row.action, field: typeof row.field === "string" ? row.field.slice(0, 100) : undefined, agentId: ONBOARDING_AGENT_IDS.includes(row.agentId) ? row.agentId : undefined, source: ["user_voice", "user_text", "authorised_integration", "legacy_import"].includes(row.source) ? row.source : undefined, actor: ["user", "assistant", "system"].includes(row.actor) ? row.actor : "system", at: row.at, detail: typeof row.detail === "string" ? row.detail.slice(0, 180) : undefined }];
  }) : [];
  return { schemaVersion: 3, legacyMigrationComplete: raw?.legacyMigrationComplete === true,
    ownerAccountId: typeof raw?.ownerAccountId === "string" && /^[a-zA-Z0-9._:-]{1,128}$/.test(raw.ownerAccountId) ? raw.ownerAccountId : undefined,
    accountBoundAt: typeof raw?.accountBoundAt === "string" && Number.isFinite(Date.parse(raw.accountBoundAt)) ? raw.accountBoundAt : undefined,
    facts, agentProfiles, selectedAgents, consents: {
    health: typeof consents.health === "boolean" ? consents.health : consentRecords.health.status === "granted" ? true : consentRecords.health.status === "denied" || consentRecords.health.status === "revoked" ? false : null,
    finance: typeof consents.finance === "boolean" ? consents.finance : consentRecords.finance.status === "granted" ? true : consentRecords.finance.status === "denied" || consentRecords.finance.status === "revoked" ? false : null,
    relationships: typeof consents.relationships === "boolean" ? consents.relationships : consentRecords.relationships.status === "granted" ? true : consentRecords.relationships.status === "denied" || consentRecords.relationships.status === "revoked" ? false : null,
  }, consentRecords, consentHistory, pendingChanges, auditTrail };
}

export function normaliseOnboardingState(raw: any): OnboardingState {
  const statuses: OnboardingState["status"][] = ["not_started", "awaiting_consent", "in_progress", "paused", "deferred", "completed", "declined"];
  const consent = ["unknown", "accepted", "declined"].includes(raw?.consent) ? raw.consent : "unknown";
  const list = (value: unknown) => Array.isArray(value) ? [...new Set(value.filter((id: unknown) => typeof id === "string").map((id: string) => id.slice(0, 100)))].slice(-100) : [];
  const pending = raw?.pendingConfirmation && typeof raw.pendingConfirmation.value === "string" && typeof raw.pendingConfirmation.questionId === "string"
    ? { questionId: raw.pendingConfirmation.questionId.slice(0, 100), value: raw.pendingConfirmation.value.slice(0, 500), source: raw.pendingConfirmation.source === "user_voice" ? "user_voice" as const : "user_text" as const }
    : undefined;
  return {
    status: statuses.includes(raw?.status) ? raw.status : "not_started",
    consent,
    mode: raw?.mode === "returning" ? "returning" : "initial",
    currentQuestionId: typeof raw?.currentQuestionId === "string" ? raw.currentQuestionId.slice(0, 100) : undefined,
    askedQuestionIds: list(raw?.askedQuestionIds),
    completedQuestionIds: list(raw?.completedQuestionIds),
    skippedQuestionIds: list(raw?.skippedQuestionIds),
    lastPromptAt: typeof raw?.lastPromptAt === "string" ? raw.lastPromptAt : undefined,
    lastReturnPromptAt: typeof raw?.lastReturnPromptAt === "string" ? raw.lastReturnPromptAt : undefined,
    pendingConfirmation: pending,
  };
}

export function resolveOnboardingLanguage(value: string, fallback: OnboardingLanguage = "en"): OnboardingLanguage {
  const text = String(value || "").trim().toLowerCase();
  const hasScript = (minimum: number, maximum: number) => Array.from(text).some(character => {
    const point = character.codePointAt(0) || 0;
    return point >= minimum && point <= maximum;
  });
  if (hasScript(0x0D00, 0x0D7F) || /malayalam|മലയാളം/.test(text)) return "ml";
  if (hasScript(0x0B80, 0x0BFF) || /tamil|தமிழ்/.test(text)) return "ta";
  if (hasScript(0x0900, 0x097F) || /hindi|हिंदी|हिन्दी/.test(text)) return "hi";
  if (/english|inglish|ஆங்கிலம்|ഇംഗ്ലീഷ്|अंग्रेज़ी/.test(text)) return "en";
  return fallback;
}

export function languageSettings(language: OnboardingLanguage): { label: string; input: string; output: string } {
  const map = {
    en: { label: "English", input: "en-IN", output: "en" },
    ml: { label: "Malayalam", input: "ml-IN", output: "ml" },
    hi: { label: "Hindi", input: "hi-IN", output: "hi" },
    ta: { label: "Tamil", input: "ta-IN", output: "ta" },
  };
  return map[language];
}

const AGENT_ALIASES: Record<AgentId, RegExp> = {
  routine: /daily|routine|plan|planner|schedule|task|reminder|commitment|ദിനചര്യ|ദിവസ|योजना|दिनचर्या|திட்டம்|தினசரி|அட்டவணை/i,
  study: /study|education|exam|course|college|school|nursing|learning|assignment|പഠ|വിദ്യാഭ്യാസ|पढ़|परीक्षा|படிப்|கல்வி|தேர்வு/i,
  career: /career|job|work|skill|internship|profession|കരിയർ|ജോലി|कैरियर|नौकरी|தொழில்|வேலை/i,
  health: /health|fitness|medical|physical|ആരോഗ്യ|स्वास्थ्य|सेहत|உடல்நலம்|ஆரோக்கிய/i,
  medication: /medication|medicine|tablet|pill|മരുന്ന്|दवा|औषधि|மருந்து/i,
  diet: /diet|nutrition|food|meal|ഭക്ഷ|പോഷക|आहार|खाना|पोषण|உணவு|ஊட்ட/i,
  sleep: /sleep|rest|bedtime|ഉറക്ക|निद्रा|नींद|தூக்கம்|உறக்க/i,
  wellness: /wellness|mental|stress|emotion|mood|ക്ഷേമ|മാനസിക|तनाव|मानसिक|மனநலம்|மனஅழுத்த/i,
  skincare: /skin|skincare|ചർമ്മ|त्वचा|தோல்/i,
  activity: /activity|exercise|workout|walking|fitness|വ്യായാമ|നടത്തം|व्यायाम|चलना|உடற்பயிற்சி|நடை/i,
  finance: /finance|money|budget|saving|expense|income|സാമ്പത്തിക|പണം|बजट|पैसा|वित्त|நிதி|பணம்|சேமிப்பு/i,
  relationships: /relationship|family|friend|people|ബന്ധം|കുടുംബം|परिवार|रिश्त|संबंध|உறவு|குடும்பம்/i,
  spiritual: /spiritual|bible|prayer|faith|devotion|ആത്മീയ|പ്രാർത്ഥന|വിശ്വാസ|आध्यात्मिक|प्रार्थना|आस्था|ஆன்மிக|ஜெப|விசுவாச/i,
  digital: /digital|social|screen|phone|instagram|youtube|whatsapp|facebook|ഡിജിറ്റൽ|സോഷ്യൽ|सोशल|स्क्रीन|डिजिटल|சமூக|திரை|டிஜிட்டல்/i,
  market: /market|research|company|industry|invest|sector|മാർക്കറ്റ്|ഗവേഷ|बाज़ार|शोध|कंपनी|ஆராய்ச்சி|சந்தை/i,
  documents: /document|file|paper|record|ദസ്താവേജ്|രേഖ|फ़ाइल|दस्तावेज़|आवेदन|ஆவணம்|கோப்பு/i,
  privacy: /privacy|security|memory|remember|private|സ്വകാര്യ|ഓർമ്മ|സുരക്ഷ|गोपनीयता|सुरक्षा|याद|தனியுரிமை|பாதுகாப்பு|நினைவ/i,
};

export function selectedAgentsFromAnswer(answer: string): AgentId[] {
  const value = String(answer || "").trim();
  if (!value) return [];
  if (/\b(all|everything|all areas)\b|എല്ലാം|सभी|सब|அனைத்தும்/i.test(value)) return [...ONBOARDING_AGENT_IDS];
  return ONBOARDING_AGENT_IDS.filter(id => AGENT_ALIASES[id].test(value));
}

export function getOnboardingQuestion(questionId: string | undefined, language: OnboardingLanguage, profile?: PersonalProfile): { id: string; text: string; field?: string; agentId?: AgentId; consentKey?: ConsentKey; sensitive?: boolean; kind: "core" | "agent" | "consent" | "confirmation" } | null {
  if (!questionId) return null;
  if (questionId.startsWith("consent-")) {
    const key = questionId.slice("consent-".length) as ConsentKey;
    if (!(key in CONSENT_IDS)) return null;
    return { id: questionId, text: COPY[language].sensitive[key], consentKey: key, sensitive: true, kind: "consent" };
  }
  if (questionId === "confirm:preferred-name") {
    const value = profile?.facts?.preferredName?.value || "";
    return { id: questionId, text: COPY[language].confirmation.replace("{value}", value), field: "preferredName", kind: "confirmation" };
  }
  const question = [...CORE_ONBOARDING_QUESTIONS, ...AGENT_ONBOARDING_QUESTIONS].find(item => item.id === questionId);
  if (!question) return null;
  return {
    id: question.id, text: question.prompt[language], field: question.field, agentId: question.agentId,
    consentKey: question.consentKey, sensitive: question.sensitive, kind: question.agentId ? "agent" : "core",
  };
}

function orderedQuestions(profile: PersonalProfile): Question[] {
  return [...CORE_ONBOARDING_QUESTIONS, ...AGENT_ONBOARDING_QUESTIONS.filter(question => question.agentId && profile.selectedAgents.includes(question.agentId))];
}

function hasConfirmedQuestionFact(question: Question, profile: PersonalProfile): boolean {
  const fact = question.agentId
    ? profile.agentProfiles[question.agentId]?.[question.field]
    : profile.facts[question.field];
  return fact?.confirmationStatus === "confirmed" && !!fact.value.trim();
}

export function getNextOnboardingQuestion(state: OnboardingState, profile: PersonalProfile, language: OnboardingLanguage = "en"): ReturnType<typeof getOnboardingQuestion> {
  const completed = new Set(state.completedQuestionIds);
  const skipped = new Set(state.skippedQuestionIds);
  const questions = orderedQuestions(profile).sort((a, b) => Number(Boolean(b.consentKey)) - Number(Boolean(a.consentKey)));
  // Resolve every required category consent before asking any specialist
  // question, so a non-sensitive question cannot jump ahead of a consent.
  const requiredConsentKeys = [...new Set(
    questions.filter(question => question.consentKey).map(question => question.consentKey as ConsentKey)
  )];
  for (const key of requiredConsentKeys) {
    if (profile.consents[key] !== true && profile.consents[key] !== false) {
      const consentId = CONSENT_IDS[key];
      if (!completed.has(consentId) && !skipped.has(consentId)) {
        return getOnboardingQuestion(consentId, language, profile);
      }
    }
  }
  for (const question of questions) {
    if (completed.has(question.id) || skipped.has(question.id) || hasConfirmedQuestionFact(question, profile)) continue;
    if (question.consentKey) {
      const consent = profile.consents[question.consentKey];
      if (consent === false) continue;
      if (consent !== true) {
        const consentId = CONSENT_IDS[question.consentKey];
        if (!completed.has(consentId) && !skipped.has(consentId)) return getOnboardingQuestion(consentId, language, profile);
        continue;
      }
    }
    return getOnboardingQuestion(question.id, language, profile);
  }
  return null;
}

export function getNextSkippedQuestion(state: OnboardingState, profile: PersonalProfile): string | undefined {
  for (const question of orderedQuestions(profile)) {
    if (!state.skippedQuestionIds.includes(question.id) || hasConfirmedQuestionFact(question, profile)) continue;
    if (question.consentKey && profile.consents[question.consentKey] !== true) continue;
    return question.id;
  }
  return undefined;
}

/**
 * Extracts only explicitly signposted, ordinary profile details from longer answers.
 * It deliberately avoids diagnosis, identity, financial values and other sensitive inference.
 */
export function extractExplicitCoreFacts(answer: string): Record<string, string> {
  const text = String(answer || "").trim().slice(0, 2000);
  const patterns: Array<[string, RegExp]> = [
    ["location", /\b(?:i live in|i am based in|i'm based in|currently based in|based in|living in)\s+([^,.!?;\n]{2,100}?)(?=\s+(?:and|but|while)\b|[,.!?;\n]|$)/i],
    ["currentStudyWork", /\b(?:i am studying|i'm studying|i study|i work as|i'm working as|i am working as|i work at)\s+([^.!?;\n]{2,180})/i],
    ["goals", /\b(?:my goals? (?:are|is)|i want to achieve|i am working toward|i'm working toward)\s+([^.!?;\n]{2,240})/i],
    ["routine", /\b(?:my routine is|i usually|every day i)\s+([^.!?;\n]{2,240})/i],
    ["interests", /\b(?:i am interested in|i'm interested in|my interests include|i enjoy|i like)\s+([^.!?;\n]{2,240})/i],
  ];
  const extracted: Record<string, string> = {};
  for (const [field, pattern] of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim().replace(/\s+/g, " ").slice(0, 240);
    if (value && value.length >= 2) extracted[field] = value;
  }
  return extracted;
}

export function makeProfileFact(value: string, source: ProfileSource, options: {
  sensitive?: boolean; consentKey?: ConsentKey; confirmed?: boolean; agentId?: AgentId;
  allowedAgents?: AgentId[]; allowedGroups?: Group[]; allowCentralBrain?: boolean; allowRemoteUse?: boolean;
  purpose?: string; retentionPolicy?: ProfileRetentionPolicy; expiresAt?: string;
} = {}): ProfileFact {
  const now = new Date().toISOString();
  const allowedAgents = options.allowedAgents || (options.agentId ? [options.agentId] : []);
  const allowedGroups = options.allowedGroups || [...new Set(allowedAgents.flatMap(id => PROFILE_AGENT_GROUPS[id] || []))];
  const retentionPolicy = options.retentionPolicy || "until_deleted";
  return {
    value: value.trim().slice(0, 1000),
    revision: 1,
    source,
    confirmationStatus: options.confirmed === false ? "pending" : "confirmed",
    sensitivity: options.sensitive ? "sensitive" : "normal",
    consentKey: options.consentKey,
    createdAt: now,
    updatedAt: now,
    confirmedAt: options.confirmed === false ? undefined : now,
    lastReviewedAt: options.confirmed === false ? undefined : now,
    retentionPolicy,
    expiresAt: retentionPolicy === "expires" ? options.expiresAt : undefined,
    access: {
      allowCentralBrain: options.allowCentralBrain !== false,
      allowedAgents: [...new Set(allowedAgents)],
      allowedGroups: [...new Set(allowedGroups)],
      // Remote processing is an independent, explicit per-fact permission and defaults off.
      allowRemoteUse: options.allowRemoteUse === true,
      purpose: options.purpose?.trim().slice(0, 240),
    },
  };
}

export function recordProfileConsent(profile: PersonalProfile, key: ConsentKey, status: ProfileConsentRecord["status"]): PersonalProfile {
  const now = new Date().toISOString();
  const allowed = status === "granted";
  const next = {
    ...profile,
    consents: { ...profile.consents, [key]: status === "not_asked" ? null : allowed },
    consentRecords: { ...profile.consentRecords, [key]: consentRecord(status, CONSENT_PURPOSES[key], now) },
    consentHistory: { ...profile.consentHistory, [key]: [...(profile.consentHistory?.[key] || []), { status, purpose: CONSENT_PURPOSES[key], decidedAt: now }].slice(-50) },
    // Any non-granted decision immediately disables remote use of facts in this consent category.
    facts: Object.fromEntries(Object.entries(profile.facts).map(([field, fact]) => [field, fact.consentKey === key && !allowed ? { ...fact, revision: (fact.revision || 1) + 1, access: { ...fact.access, allowRemoteUse: false }, updatedAt: now } : fact])),
    agentProfiles: Object.fromEntries(Object.entries(profile.agentProfiles).map(([agentId, rows]) => [agentId, Object.fromEntries(Object.entries(rows || {}).map(([field, fact]) => [field, fact.consentKey === key && !allowed ? { ...fact, revision: (fact.revision || 1) + 1, access: { ...fact.access, allowRemoteUse: false }, updatedAt: now } : fact]))])) as PersonalProfile["agentProfiles"],
  };
  return recordProfileAudit(next, { action: status === "granted" ? "consent_granted" : status === "revoked" ? "consent_revoked" : status === "denied" ? "consent_denied" : "access_changed", field: key, detail: `Consent status changed to ${status}.` }, now);
}

export function setProfileConsent(profile: PersonalProfile, key: ConsentKey, allowed: boolean): PersonalProfile {
  const previous = profile.consentRecords[key]?.status;
  return recordProfileConsent(profile, key, allowed ? "granted" : previous === "granted" ? "revoked" : "denied");
}

export function containsCredentialLikeValue(value: string): boolean {
  const text = String(value || "").trim();
  const credentialPatterns = [
    /\b(?:password|passcode|pin|otp|one[ -]?time (?:password|code)|verification code|api[ _-]?key|access token|refresh token|secret key)\s*(?:is|:|=)\s*\S+/i,
    /\b(?:card number|cvv|cvc|bank account number|account password|passport number|national id number|government id number)\s*(?:is|:|=)\s*[\w-]+/i,
  ];
  return credentialPatterns.some(pattern => pattern.test(text));
}

export function isSafeProfileValue(value: string): boolean {
  const text = String(value || "").trim();
  return !!text && text.length <= 1000 && !containsCredentialLikeValue(text);
}

export type ExplicitProfileUpdate = { field: string; value: string; agentId?: AgentId };

const AGENT_UPDATE_ALIASES: Partial<Record<AgentId, string[]>> = {
  routine: ["commitments", "daily commitments", "routine schedule"],
  study: ["education", "education details", "study profile", "course details", "exam details"],
  career: ["career direction", "career goals", "skills and experience"],
  health: ["health context", "health details"],
  medication: ["medication support", "medication reminders"],
  diet: ["diet preferences", "food preferences", "dietary preferences"],
  sleep: ["sleep schedule", "sleep times"],
  wellness: ["wellbeing context", "wellness preferences"],
  skincare: ["skincare preferences", "skin care preferences", "skincare context"],
  activity: ["activity preferences", "activity goals", "exercise preferences"],
  finance: ["financial goals", "budget goals", "saving goals"],
  relationships: ["personal responsibilities", "relationship commitments"],
  spiritual: ["spiritual preferences", "faith goals", "spiritual routine"],
  market: ["research interests", "market research interests"],
  digital: ["digital preferences", "social media preferences"],
  documents: ["document workflow", "document preferences"],
  privacy: ["memory preferences", "privacy preferences"],
};

function normaliseUpdateLabel(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function parseExplicitAgentProfileUpdate(answer: string): ExplicitProfileUpdate | null {
  const text = String(answer || "").trim().replace(/\s+/g, " ").slice(0, 1200);
  const match = text.match(/^(?:please\s+)?(?:update|change|correct|replace)\s+(?:my\s+)?(.+?)\s+(?:to|with)\s+(.+?)[.!?]?$/i)
    || text.match(/^my\s+(.+?)\s+(?:is now|has changed to|are now)\s+(.+?)[.!?]?$/i);
  if (!match) return null;
  const label = normaliseUpdateLabel(match[1]);
  const value = match[2].trim().replace(/[.!?]+$/, "").slice(0, 1000);
  if (label.length < 3 || !isSafeProfileValue(value)) return null;
  for (const question of AGENT_ONBOARDING_QUESTIONS) {
    if (!question.agentId || !question.field) continue;
    const labels = [question.field.replace(/([A-Z])/g, " $1"), question.agentId, ...(AGENT_UPDATE_ALIASES[question.agentId] || [])].map(normaliseUpdateLabel);
    if (labels.includes(label)) return { field: question.field, agentId: question.agentId, value };
  }
  return null;
}

export function parseExplicitProfileUpdate(answer: string): ExplicitProfileUpdate | null {
  const text = String(answer || "").trim().replace(/\s+/g, " ").slice(0, 1200);
  const patterns: Array<[string, RegExp]> = [
    ["preferredName", /^(?:please\s+)?(?:call me|you can call me|my name is)\s+(.+?)[.!?]?$/i],
    ["location", /^(?:i (?:now )?live in|i moved to|i am based in|i'm based in|my location is)\s+(.+?)[.!?]?$/i],
    ["goals", /^(?:my goals? (?:are|is)|i want to achieve)\s+(.+?)[.!?]?$/i],
    ["routine", /^(?:my routine is|i usually)\s+(.+?)[.!?]?$/i],
    ["currentStudyWork", /^(?:i am studying|i'm studying|i study|i work as|i'm working as|i am working as)\s+(.+?)[.!?]?$/i],
    ["interests", /^(?:my interests include|i am interested in|i'm interested in|i enjoy)\s+(.+?)[.!?]?$/i],
  ];
  for (const [field, pattern] of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim().replace(/[.!?]+$/, "").slice(0, 1000);
    if (value && value.length >= 2 && isSafeProfileValue(value)) return { field, value };
  }
  return null;
}

export function queueProfileChange(profile: PersonalProfile, update: ExplicitProfileUpdate, source: ProfileSource): { profile: PersonalProfile; proposal?: ProfileChangeProposal; changed: boolean } {
  if (!isSafeProfileValue(update.value) || !["user_voice", "user_text"].includes(source)) return { profile, changed: false };
  const existing = update.agentId ? profile.agentProfiles[update.agentId]?.[update.field] : profile.facts[update.field];
  const sensitiveQuestion = update.agentId ? AGENT_ONBOARDING_QUESTIONS.find(question => question.agentId === update.agentId && question.field === update.field) : undefined;
  const consentKey = existing?.consentKey || sensitiveQuestion?.consentKey;
  if (sensitiveQuestion?.sensitive && (!consentKey || profile.consents[consentKey] !== true || profile.consentRecords[consentKey]?.status !== "granted")) return { profile, changed: false };
  if (existing?.value.trim().toLocaleLowerCase() === update.value.trim().toLocaleLowerCase()) return { profile, changed: false };
  if (!existing || existing.confirmationStatus !== "confirmed") {
    const fact = makeProfileFact(update.value, source, {
      sensitive: existing?.sensitivity === "sensitive" || sensitiveQuestion?.sensitive === true,
      consentKey,
      agentId: update.agentId,
      purpose: `User correction for ${update.field}`,
      allowedAgents: existing?.access.allowedAgents,
      allowedGroups: existing?.access.allowedGroups,
      allowCentralBrain: existing?.access.allowCentralBrain,
      allowRemoteUse: existing?.access.allowRemoteUse === true,
      retentionPolicy: existing?.retentionPolicy,
      expiresAt: existing?.expiresAt,
    });
    const next = update.agentId
      ? { ...profile, agentProfiles: { ...profile.agentProfiles, [update.agentId]: { ...(profile.agentProfiles[update.agentId] || {}), [update.field]: fact } } }
      : { ...profile, facts: { ...profile.facts, [update.field]: fact } };
    return { profile: recordProfileAudit(next, { action: existing ? "fact_updated" : "fact_created", field: update.field, agentId: update.agentId, source, detail: "Explicit user-stated profile detail saved." }), changed: true };
  }
  const proposal: ProfileChangeProposal = {
    id: `profile-change-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    field: update.field, agentId: update.agentId, value: update.value.trim().slice(0, 1000), source,
    createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(), baseUpdatedAt: existing.updatedAt, baseRevision: existing.revision || 1,
  };
  const next = { ...profile, pendingChanges: [proposal, ...profile.pendingChanges.filter(item => item.field !== update.field || item.agentId !== update.agentId)].slice(0, 20) };
  return { profile: recordProfileAudit(next, { action: "change_proposed", field: update.field, agentId: update.agentId, source, detail: "A possible profile change awaits user approval." }), proposal, changed: false };
}

export function resolveProfileChange(profile: PersonalProfile, proposalId: string, accept: boolean): PersonalProfile {
  const proposal = profile.pendingChanges.find(item => item.id === proposalId);
  if (!proposal) return profile;
  const current = proposal.agentId ? profile.agentProfiles[proposal.agentId]?.[proposal.field] : profile.facts[proposal.field];
  if (isProfileChangeStale(profile, proposal)) {
    const pendingChanges = profile.pendingChanges.filter(item => item.id !== proposalId);
    return recordProfileAudit({ ...profile, pendingChanges }, { action: "profile_conflict", field: proposal.field, agentId: proposal.agentId, source: proposal.source, detail: "A stale or expired proposal was discarded; the latest confirmed detail was kept." });
  }
  if (proposal.agentId) {
    const question = AGENT_ONBOARDING_QUESTIONS.find(item => item.agentId === proposal.agentId && item.field === proposal.field);
    const key = current?.consentKey || question?.consentKey;
    if (question?.sensitive && (!key || profile.consents[key] !== true || profile.consentRecords[key]?.status !== "granted")) {
      const pendingChanges = profile.pendingChanges.filter(item => item.id !== proposalId);
      return recordProfileAudit({ ...profile, pendingChanges }, { action: "profile_conflict", field: proposal.field, agentId: proposal.agentId, detail: "The proposal was discarded because the required sensitive-data consent is no longer active." });
    }
  }
  const pendingChanges = profile.pendingChanges.filter(item => item.id !== proposalId);
  if (!accept) return recordProfileAudit({ ...profile, pendingChanges }, { action: "change_rejected", field: proposal.field, agentId: proposal.agentId, source: proposal.source, detail: "The user kept the existing profile detail." });
  const fact = makeProfileFact(proposal.value, proposal.source, {
    sensitive: current?.sensitivity === "sensitive", consentKey: current?.consentKey,
    agentId: proposal.agentId,
    purpose: `User-confirmed correction for ${proposal.field}`,
    allowedAgents: current?.access.allowedAgents || [],
    allowedGroups: current?.access.allowedGroups || [],
    allowCentralBrain: current?.access.allowCentralBrain ?? true,
    allowRemoteUse: current?.access.allowRemoteUse === true,
    retentionPolicy: current?.retentionPolicy || "until_deleted",
    expiresAt: current?.expiresAt,
  });
  const accepted = { ...fact, createdAt: current?.createdAt || fact.createdAt, revision: (current?.revision || 0) + 1 };
  const next = proposal.agentId
    ? { ...profile, agentProfiles: { ...profile.agentProfiles, [proposal.agentId]: { ...(profile.agentProfiles[proposal.agentId] || {}), [proposal.field]: accepted } }, pendingChanges }
    : { ...profile, facts: { ...profile.facts, [proposal.field]: accepted }, pendingChanges };
  return recordProfileAudit(next, { action: "change_accepted", field: proposal.field, agentId: proposal.agentId, source: proposal.source, detail: "The user approved a profile change." });
}

export function auditProfileFactChanges(before: PersonalProfile, after: PersonalProfile): PersonalProfile {
  let next = after;
  const compare = (oldRows: Record<string, ProfileFact> = {}, newRows: Record<string, ProfileFact> = {}, agentId?: AgentId) => {
    for (const [field, fact] of Object.entries(newRows)) {
      const previous = oldRows[field];
      if (!previous || previous.updatedAt !== fact.updatedAt || previous.value !== fact.value) {
        next = recordProfileAudit(next, { action: previous ? "fact_updated" : "fact_created", field, agentId, source: fact.source, detail: "Profile detail saved during guided onboarding." });
      }
    }
  };
  compare(before.facts, after.facts);
  for (const agentId of ONBOARDING_AGENT_IDS) compare(before.agentProfiles[agentId] || {}, after.agentProfiles[agentId] || {}, agentId);
  return next;
}

export function buildProfileQualityReport(profile: PersonalProfile, onboarding?: OnboardingState): { complete: number; pending: number; stale: number; skipped: number; unanswered: number; selectedAgents: number; configuredAgents: number; completionPercent: number; issues: string[] } {
  const facts = [...Object.values(profile.facts), ...Object.values(profile.agentProfiles).flatMap(rows => Object.values(rows || {}))];
  const complete = facts.filter(fact => fact.confirmationStatus === "confirmed").length;
  const pending = facts.filter(fact => fact.confirmationStatus === "pending").length + profile.pendingChanges.length;
  const staleFacts = getStaleProfileFacts(profile);
  const stale = staleFacts.length;
  const configuredAgents = profile.selectedAgents.filter(agentId => Object.keys(profile.agentProfiles[agentId] || {}).some(field => profile.agentProfiles[agentId]?.[field]?.confirmationStatus === "confirmed")).length;
  const issues: string[] = [];
  if (pending) issues.push(`${pending} profile item(s) still need confirmation or approval.`);
  if (stale) issues.push(`${stale} confirmed profile detail(s) have not been reviewed in at least 180 days.`);
  const sensitiveWithoutConsent = facts.filter(fact => fact.sensitivity === "sensitive" && (!fact.consentKey || profile.consents[fact.consentKey] !== true));
  if (sensitiveWithoutConsent.length) issues.push(`${sensitiveWithoutConsent.length} sensitive fact(s) are blocked because the matching consent is absent or revoked.`);
  if (profile.selectedAgents.some(agentId => !profile.agentProfiles[agentId] || !Object.values(profile.agentProfiles[agentId] || {}).some(fact => fact.confirmationStatus === "confirmed"))) issues.push("Some selected specialist areas do not yet have a confirmed profile detail.");
  if (facts.some(fact => fact.access.allowRemoteUse && (!fact.access.allowCentralBrain || !fact.access.allowedAgents.length || !fact.access.allowedGroups.length))) issues.push("A profile fact has remote sharing enabled without a complete Central Brain, specialist and data-group scope.");
  if (facts.some(fact => fact.sensitivity === "sensitive" && fact.access.allowRemoteUse && (!fact.consentKey || profile.consentRecords[fact.consentKey]?.status !== "granted"))) issues.push("A sensitive fact has remote sharing enabled without current category consent; it will be blocked from requests.");
  for (const key of ["health", "finance", "relationships"] as ConsentKey[]) if (profile.consentRecords[key].status === "not_asked" && profile.selectedAgents.some(agentId => AGENT_ONBOARDING_QUESTIONS.some(question => question.agentId === agentId && question.consentKey === key))) issues.push(`Optional ${key} consent has not been decided for a selected specialist area.`);
  const requiredQuestions = [...CORE_ONBOARDING_QUESTIONS, ...AGENT_ONBOARDING_QUESTIONS.filter(question => question.agentId && profile.selectedAgents.includes(question.agentId) && (!question.consentKey || profile.consents[question.consentKey] === true))];
  const answered = requiredQuestions.filter(question => hasConfirmedQuestionFact(question, profile)).length;
  const skippedIds = new Set(onboarding?.skippedQuestionIds || []);
  const skipped = requiredQuestions.filter(question => skippedIds.has(question.id) && !hasConfirmedQuestionFact(question, profile)).length;
  const unanswered = Math.max(0, requiredQuestions.length - answered - skipped);
  if (skipped) issues.push(`${skipped} selected profile question(s) were skipped and remain incomplete until you choose to answer them.`);
  if (unanswered) issues.push(`${unanswered} selected profile question(s) have not yet been answered or confirmed.`);
  return { complete, pending, stale, skipped, unanswered, selectedAgents: profile.selectedAgents.length, configuredAgents, completionPercent: requiredQuestions.length ? Math.round(answered / requiredQuestions.length * 100) : 0, issues };
}

export function classifyOnboardingControl(answer: string): "skip" | "later" | "stop" | "yes" | "no" | null {
  const text = String(answer || "").trim().toLowerCase().normalize("NFKC")
    .replace(/^[\s,;:]+|[\s,;:.!?。！？]+$/g, "");
  if (/^(skip|pass|i don'?t know|not sure|i am not sure|ഒഴിവാക്കൂ|ഒഴിവാക്കുക|അറിയില്ല|छोड़ो|छोड़ दीजिए|पता नहीं|தவிர்|விடுங்கள்|தெரியாது)$/.test(text)) return "skip";
  if (/^(later|not now|maybe later|not at the moment|പിന്നീട്|പിന്നെ|ശേഷം|ഇപ്പോൾ വേണ്ട|बाद में|अभी नहीं|பிறகு|பின்னர்|இப்போது வேண்டாம்)$/.test(text)) return "later";
  if (/^(stop|stop onboarding|end onboarding|നിർത്തൂ|നിർത്തുക|മതി|रोकें|बंद करें|நிறுத்து|நிறுத்துங்கள்)$/.test(text)) return "stop";
  if (/^(yes|yeah|yep|sure|i agree|yes i agree|yes please|correct|that's right|that is right|right|അതെ|ശരി|ஆம்|சரி|हाँ|हां|जी|सही)$/.test(text)) return "yes";
  if (/^(no|nope|no thanks|i do not agree|i don't agree|not correct|അല്ല|ഇല്ല|വേണ്ട|ഇല്ല നന്ദി|இல்லை|வேண்டாம்|நான் விரும்பவில்லை|नहीं|ना|नहीं चाहिए|गलत)$/.test(text)) return "no";
  // Speech recognisers often prepend a polite phrase or keep the rest of a short yes/no answer.
  const trimmed = text.replace(/^(please|okay|ok|well|um|uh)[, ]+/i, "");
  if (/^(yes|yeah|yep|sure|i agree|yes please|correct|that's right|that is right)(\b|$)/.test(trimmed)) return "yes";
  if (/^(no|nope|no thanks|not correct|i don't agree|i do not agree|no[, ]+(?:i don't want to|i do not want to|i would rather not|please don't|thanks))(\b|$)/.test(trimmed)) return "no";
  if (/^(later|not now|maybe later)(\b|$)/.test(trimmed)) return "later";
  if (/^(അതെ|ശരി)(?:$|[, ])/.test(trimmed) || /^(हाँ|हां|जी|सही)(?:$|[, ])/.test(trimmed) || /^(ஆம்|சரி)(?:$|[, ])/.test(trimmed)) return "yes";
  if (/^(അല്ല|ഇല്ല|വേണ്ട)(?:$|[, ])/.test(trimmed) || /^(नहीं|ना|नहीं चाहिए|गलत)(?:$|[, ])/.test(trimmed) || /^(இல்லை|வேண்டாம்)(?:$|[, ])/.test(trimmed)) return "no";
  if (/^(skip|pass|i don'?t know|not sure)(\b|$)/.test(trimmed)) return "skip";
  if (/^(stop|stop onboarding|end onboarding)(\b|$)/.test(trimmed)) return "stop";
  return null;
}

export function onboardingQuestionCount(profile: PersonalProfile): number {
  return orderedQuestions(profile).filter(question => !hasConfirmedQuestionFact(question, profile)).length;
}

export function onboardingLanguageFromProfile(profileLanguage: string, fallback: OnboardingLanguage = "en"): OnboardingLanguage {
  return resolveOnboardingLanguage(profileLanguage, fallback);
}
