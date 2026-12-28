/*
 * QuizbyBhaiya — ज्ञानालय (by Raushan Bhaiya)
 * Firebase & App Configuration
 *
 * महत्वपूर्ण:
 * 1. `adminEmail` में वह Email लिखें जिसे आपने Firebase Authentication में Admin बनाया है।
 * 2. `rules.json` में भी `YOUR_ADMIN_EMAIL@example.com` को उसी Email से बदलकर Firebase Console
 *    -> Realtime Database -> Rules में Publish करें।
 * 3. एडमिन पैनल का पासवर्ड बदलने के लिए एडमिन पैनल -> एक्सपोर्ट व सुरक्षा -> "SHA-256 हैश बनाएँ" का उपयोग करें
 *    और नीचे `adminPasswordSha256` में केवल नया SHA-256 हैश पेस्ट करें।
 */
window.QUIZBYBHAIYA_CONFIG = {
  appName: "QuizbyBhaiya",
  instituteName: "ज्ञानालय",
  teacherName: "Raushan Bhaiya",
  instagram: "@bhaiya_raushan",
  instagramUrl: "https://instagram.com/bhaiya_raushan",
  youtube: "@MidnightStudyy",
  youtubeUrl: "https://youtube.com/@MidnightStudyy",
  classOnly: "Class 10",

  // केवल SHA-256 हैश रखें — प्लेन टेक्स्ट पासवर्ड यहाँ कभी न लिखें
  adminPasswordSha256: "0eb5051361fb0b18b253ed7884df46ec8aba5a39b18556908c1449c830285528",

  // Firebase Email/Password Admin Email (rules.json में भी यही Email भरें)
  adminEmail: "modiraushan16gb@gmail.com",

  // Firebase Realtime Database Configuration (जुड़ा हुआ है!)
  firebaseEnabled: true,
  firebaseConfig: {
    apiKey: "AIzaSyCuwsVWbNUJDRkm_0yd7k0KBpTYZo7vkSE",
    authDomain: "quizbybhaiya.firebaseapp.com",
    databaseURL: "https://quizbybhaiya-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "quizbybhaiya",
    storageBucket: "quizbybhaiya.firebasestorage.app",
    messagingSenderId: "111150892398",
    appId: "1:111150892398:web:17f3e0c03077f0adaaad7f",
    measurementId: "G-BLV15XSB6Q"
  },

  // डिफ़ॉल्ट टेस्ट सेटिंग्स (Admin Panel से भी बदली जा सकती हैं)
  defaults: {
    timerMinutes: 45,
    questionCount: 0, // 0 = सेट के सभी प्रश्न
    shuffleQuestions: false,
    shuffleOptions: false,
    negativeMarking: 0,
    passHighPct: 80,
    passLowPct: 40,
    ticker: "🎉 ज्ञानालय (by Raushan Bhaiya) • Class 10 Bihar Board QuizbyBhaiya में आपका स्वागत है! • रोज़ाना 'आज का क्विज़' दें और लीडरबोर्ड पर टॉप करें! • Instagram: @bhaiya_raushan • YouTube: @MidnightStudyy",
    notice: "सभी छात्र प्रतिदिन एक पूरा सेट और मॉडल सेट 2027 हल करें। गलत हुए प्रश्नों का तुरंत दोबारा अभ्यास करें।",
    homeBanner: {
      img: "",
      link: "https://youtube.com/@MidnightStudyy",
      caption: "ज्ञानालय — Class 10 Bihar Board तैयारी @MidnightStudyy"
    },
    testAd: {
      img: "",
      link: "https://instagram.com/bhaiya_raushan",
      label: "ज्ञानालय @bhaiya_raushan"
    }
  }
};
