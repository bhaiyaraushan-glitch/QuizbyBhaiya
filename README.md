# QuizbyBhaiya — ज्ञानालय (by Raushan Bhaiya)

**Class 10 Bihar Board Quiz & Question Bank App**
- Instagram: `@bhaiya_raushan`
- YouTube: `@MidnightStudyy`

## फ़ाइल संरचना
- `index.html` — मुख्य ऐप UI (काला-लाल-सफ़ेद थीम, Dark/Light टॉगल, मोबाइल व Webintoapp अनुकूल)
- `extra.js` — पूरा ऐप लॉजिक, बिना OTP लॉग-इन, फ़ुल-स्क्रीन टेस्ट, लीडरबोर्ड, खोज, बुकमार्क, एडमिन पैनल (SHA-256 + साइडबार) और Firebase सिंक
- `questions-data.js` — `window.GYANALAYA_QUIZ_DATA` (**8,085 Objective प्रश्न**: 70 सिटींग सेट, 14 Math NCERT अध्याय, 9 हिंदी व्याकरण टॉपिक)
- `bank.js` — `window.GYANALAYA_BANK_DATA` (**1,523 Subjective प्रश्न-उत्तर**: गणित 14 अध्याय + हल व सांख्यिकी तालिकाएँ, विज्ञान, सामाजिक विज्ञान, हिंदी, संस्कृत)
- `config.js` — Firebase Config और डिफ़ॉल्ट सेटिंग्स (अपनी Firebase values भरें)
- `rules.json` — Firebase Realtime Database Security Rules (`YOUR_ADMIN_EMAIL@example.com` को अपने Admin Email से बदलें)
- `logo.png` — QuizbyBhaiya / ज्ञानालय लोगो (512×512 PNG)

## 1. GitHub Pages पर होस्ट कैसे करें
1. GitHub पर नया रिपॉजिटरी बनाएँ (जैसे `QuizbyBhaiya`).
2. ये सभी 7 मुख्य फ़ाइलें (`index.html`, `extra.js`, `questions-data.js`, `bank.js`, `config.js`, `rules.json`, `logo.png`) रूट फ़ोल्डर में अपलोड करें।
3. **Settings → Pages → Source: Deploy from a branch (`main`, `/root`)** चुनें।
4. कुछ सेकंड में आपका लाइव लिंक तैयार हो जाएगा।

## 2. Firebase Realtime Database + Email/Password सेटअप
1. [Firebase Console](https://console.firebase.google.com) में प्रोजेक्ट बनाएँ।
2. **Realtime Database** चालू करें और **Authentication → Sign-in method → Email/Password** चालू करें।
3. **Authentication → Users** में अपना Admin Email और Password जोड़ें।
4. `config.js` में:
   - `firebaseEnabled: true` करें
   - `adminEmail` में अपना Admin Email लिखें
   - `firebaseConfig` की सभी values भरें
5. `rules.json` में हर जगह `YOUR_ADMIN_EMAIL@example.com` को अपने Admin Email से बदलें और Firebase **Realtime Database → Rules** में पेस्ट करके **Publish** करें।

## 3. एडमिन पैनल पासवर्ड (SHA-256)
- एडमिन पैनल केवल **SHA-256 हैश** से लॉग-इन करता है (कोड या UI में प्लेन पासवर्ड कहीं नहीं दिखता)।
- बदलने के लिए एडमिन पैनल → **एक्सपोर्ट व सुरक्षा** → नया पासवर्ड डालकर **"SHA-256 हैश बनाएँ"** दबाएँ और `config.js` में `adminPasswordSha256` की जगह पेस्ट करें।
- **जरूरी:** बदलाव सभी छात्रों को दिखाने के लिए Firebase कनेक्ट करके एडमिन पैनल → **डैशबोर्ड** में Firebase Email/Password से लॉग-इन करना अनिवार्य है।

## 4. Webintoapp से Android APK
1. पहले GitHub Pages पर लाइव करें।
2. Webintoapp में अपना GitHub Pages URL डालें और `logo.png` को ऐप आइकन के रूप में अपलोड करें।
3. APK जनरेट करके फ़ोन में इंस्टॉल करें।

## 5. डेटा नोट्स (स्रोत `QUESTION_बैंक.zip` से)
- `Social Science` के 2020–2026 Objective Sitting Sets स्रोत zip में मौजूद नहीं थे (सिर्फ़ Subjective `Social_Science.docx` था)।
- `MATH OBJECTIVE CHAPTERWISE FROM QUESTION BANK/4 Statistics.docx` को सुधारकर **अध्याय 14: सांख्यिकी** कर दिया गया है।
- Math Chapterwise (1,066 प्रश्न) में से **916 प्रश्नों** की उत्तर-कुंजी 14 Math Sitting Sets से स्वतः मिलाई गई है; शेष 150 प्रश्न बिना उत्तर-कुंजी के उपलब्ध हैं (एडमिन पैनल या `questions-data.js` से अपडेट किए जा सकते हैं)।
- `SCIENCE 2023 1ST` (2), `SCIENCE 2023 2ND` (3), `HINDI 2024 SS` (1) और `HINDI 2025 FS` (1) में स्रोत फ़ाइल की उत्तर-कुंजी में 1–3 प्रविष्टियाँ कम थीं।
- Math Subjective के 51 प्रश्नों (सांख्यिकी तालिकाएँ व वास्तविक संख्याएँ) के पूर्ण चरणबद्ध हल स्वतः गणना कर जोड़े गए हैं, और बाकी अध्यायों के लिए हिंदी सूत्र-आधारित हल-विधि जोड़ी गई है।
