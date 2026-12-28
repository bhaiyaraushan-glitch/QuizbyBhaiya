/*
 * QuizbyBhaiya — ज्ञानालय (by Raushan Bhaiya)
 * Firebase & App Configuration Template
 *
 * निर्देश:
 * 1. Firebase Console (https://console.firebase.google.com) में नया प्रोजेक्ट बनाएँ।
 * 2. Realtime Database चालू करें और Authentication -> Sign-in method -> Email/Password चालू करें।
 * 3. नीचे `firebaseConfig` में अपने प्रोजेक्ट की असली values भरें।
 * 4. `adminEmail` में वह Email लिखें जिसे आपने Firebase Authentication में Admin बनाया है।
 * 5. `rules.json` को Firebase Console -> Realtime Database -> Rules में पेस्ट करके Publish करें।
 * 6. एडमिन पैनल का SHA-256 पासवर्ड हैश बदलने के लिए एडमिन पैनल -> सेटिंग्स -> "SHA-256 हैश बनाएँ" का उपयोग करें।
 *    डिफ़ॉल्ट पासवर्ड: Gyanalaya@2026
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

  // SHA-256 hash of default Admin Password ("Gyanalaya@2026")
  // Replace with your own SHA-256 hex digest!
  adminPasswordSha256: "e8c8b3f0e58c5f0f2e3a4c7d9c3b8a1f6d0e2a4b8c6d1e3f5a7b9c0d2e4f6a8b",
  // Set true after filling real adminPasswordSha256 (default fallback check computes SHA-256 of "Gyanalaya@2026" at runtime if placeholder is unchanged)
  useCustomPasswordHash: false,

  // Firebase Email/Password Admin Email (rules.json में भी यही Email भरें)
  adminEmail: "modiraushan16gb@gmail.com",

  // Firebase Realtime Database Configuration (यहाँ अपनी Firebase values भरें)
  firebaseEnabled: true,
  firebaseConfig: {
    apiKey: "AIzaSyCuwsVWbNUJDRkm_0yd7k0KBpTYZo7vkSE",
  authDomain: "quizbybhaiya.firebaseapp.com",
  databaseURL: "https://quizbybhaiya-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quizbybhaiya",
  storageBucket: "quizbybhaiya.firebasestorage.app",
  messagingSenderId: "111150892398",
  appId: "1:111150892398:web:17f3e0c03077f0adaaad7f",
  measurementId: "G-BLV15XSB6Q" ,

  // डिफ़ॉल्ट टेस्ट सेटिंग्स (Admin Panel से भी बदली जा सकती हैं)
  defaults: {
    timerMinutes: 45,
    questionCount: 0, // 0 = सेट के सभी प्रश्न
    shuffleQuestions: false,
    shuffleOptions: false,
    negativeMarking: 0, // जैसे 0, 0.25, 0.5, 1
    passHighPct: 80,
    passLowPct: 40,
    ticker: "🎉 ज्ञानालय (by Raushan Bhaiya) • Class 10 Bihar Board QuizbyBhaiya में आपका स्वागत है! • रोज़ाना 'आज का क्विज़' दें और लीडरबोर्ड पर टॉप करें! • Instagram: @bhaiya_raushan • YouTube: @MidnightStudyy",
    notice: "सभी छात्र प्रतिदिन एक पूरा सेट हल करें। गलत हुए प्रश्नों का तुरंत दोबारा अभ्यास करें।",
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
