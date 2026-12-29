export type OralSubject = "bm" | "english";

export interface OralPromptSet {
  id: string;
  subject: OralSubject;
  subjectLabel: string;
  paperCode: string;
  partLabel: string;
  maxMarks: number;
  prepSeconds: number;
  speakSeconds: number;
  langCode: "ms-MY" | "en-GB";
  accent: string;
  tint: string;
  title: string;
  theme: string;
  stimulusPassage?: string;
  cuePoints?: string[];
  mindMapCenter?: string;
  mindMapNodes?: string[];
  questions: string[];
  usefulExpressions: string[];
  examinerFocus: string;
}

export const ORAL_PROMPTS: OralPromptSet[] = [
  // ================= BAHASA MELAYU · 1103/3 =================
  {
    id: "bm-ind-gaya-hidup-sihat",
    subject: "bm",
    subjectLabel: "Bahasa Melayu",
    paperCode: "1103/3",
    partLabel: "Bahagian A · Taksiran Individu",
    maxMarks: 40,
    prepSeconds: 180,
    speakSeconds: 240,
    langCode: "ms-MY",
    accent: "#e11d48",
    tint: "#fff1f2",
    title: "Amalan Gaya Hidup Sihat dalam Kalangan Remaja",
    theme: "Kesihatan & Kebersihan",
    stimulusPassage:
      "Gaya hidup sihat merupakan asas penting untuk melahirkan generasi muda yang cergas fizikal dan cerdas minda. Namun begitu, gaya hidup moden yang terlalu bergantung pada peranti digital menyebabkan ramai remaja kurang bersenam dan gemar mengambil makanan segera yang tinggi gula serta garam. Menurut laporan kesihatan kebangsaan, kadar obesiti dalam kalangan murid sekolah menengah semakin membimbangkan. Oleh itu, amalan pemakanan seimbang berdasarkan konsep Suku-Suku Separuh, tidur yang mencukupi sekurang-kurangnya tujuh hingga lapan jam sehari, serta aktiviti riadah bersama-sama keluarga perlu dibudayakan sejak bangku sekolah.",
    questions: [
      "1. Berdasarkan petikan, apakah punca utama remaja kurang mengamalkan gaya hidup sihat?",
      "2. Nyatakan dua amalan gaya hidup sihat yang dicadangkan dalam petikan.",
      "3. Pada pendapat anda, bagaimanakah pihak sekolah dapat menggalakkan murid bersenam secara konsisten? (KBAT)",
      "4. Sekiranya rakan karib anda ketagih makanan segera dan minuman manis, apakah nasihat dan tindakan bijak yang akan anda lakukan untuk membantunya? (KBAT)",
    ],
    usefulExpressions: [
      "Pada hemat saya...",
      "Hal ini dikatakan demikian kerana...",
      "Bak kata peribahasa, 'mencegah lebih baik daripada mengubati'",
      "Melentur buluh biarlah dari rebungnya",
      "Tuntasnya / Kesimpulannya...",
    ],
    examinerFocus:
      "Jawab kesemua 4 soalan dengan ayat lengkap yang gramatis, gunakan penanda wacana dan sekurang-kurangnya satu peribahasa yang tepat untuk markah Cemerlang.",
  },
  {
    id: "bm-ind-alam-sekitar",
    subject: "bm",
    subjectLabel: "Bahasa Melayu",
    paperCode: "1103/3",
    partLabel: "Bahagian A · Taksiran Individu",
    maxMarks: 40,
    prepSeconds: 180,
    speakSeconds: 240,
    langCode: "ms-MY",
    accent: "#e11d48",
    tint: "#fff1f2",
    title: "Kelestarian Alam Sekitar & Budaya Kitar Semula 3R",
    theme: "Alam Sekitar & Teknologi Hijau",
    stimulusPassage:
      "Pencemaran plastik dan pemanasan global kini menjadi ancaman serius terhadap kelestarian bumi. Di Malaysia, ribuan tan sisa pepejal dijana setiap hari dan sebahagian besarnya berakhir di tapak pelupusan sampah. Amalan 3R iaitu Kurangkan (Reduce), Guna Semula (Reuse), dan Kitar Semula (Recycle) mampu memanjangkan jangka hayat tapak pelupusan serta mengurangkan pelepasan gas rumah hijau. Penglibatan aktif golongan remaja seperti membawa bekas makanan sendiri ke kantin, mengasingkan sisa di rumah, dan menyertai kempen penanaman pokok amat diperlukan demi memastikan khazanah alam terus terpelihara untuk generasi akan datang.",
    questions: [
      "1. Apakah maksud amalan 3R yang dinyatakan dalam petikan?",
      "2. Berdasarkan petikan, bagaimanakah remaja boleh menyumbang kepada kelestarian alam sekitar?",
      "3. Pada pandangan anda, mengapakah kesedaran kitar semula dalam kalangan masyarakat masih belum mencapai tahap optimum? (KBAT)",
      "4. Cadangkan satu projek alam sekitar yang kreatif untuk dilaksanakan di sekolah anda dan jelaskan kesannya. (KBAT)",
    ],
    usefulExpressions: [
      "Tidak dapat dinafikan bahawa...",
      "Sebagai contoh yang tuntas...",
      "Sesal dahulu pendapatan, sesal kemudian tidak berguna",
      "Berat sama dipikul, ringan sama dijinjing",
      "Secara keseluruhannya...",
    ],
    examinerFocus:
      "Huraikan isi KBAT dengan rumus I-M-B-K (Isi, Mengapa, Bagaimana/Contoh, Kesan) supaya hujah kedengaran matang dan lancar.",
  },
  {
    id: "bm-ind-ai-pendidikan",
    subject: "bm",
    subjectLabel: "Bahasa Melayu",
    paperCode: "1103/3",
    partLabel: "Bahagian A · Taksiran Individu",
    maxMarks: 40,
    prepSeconds: 180,
    speakSeconds: 240,
    langCode: "ms-MY",
    accent: "#e11d48",
    tint: "#fff1f2",
    title: "Penggunaan Kecerdasan Buatan (AI) dalam Pembelajaran",
    theme: "Sains, Teknologi & Inovasi",
    stimulusPassage:
      "Kemajuan kecerdasan buatan (AI) telah membawa transformasi besar dalam dunia pendidikan abad ke-21. Murid kini dapat menggunakan aplikasi pintar untuk mendapatkan penjelasan pantas tentang rumus matematik, menyemak tatabahasa karangan, serta merancang jadual ulang kaji secara peribadi. Walau bagaimanapun, penggunaan teknologi ini tanpa kawalan boleh menimbulkan masalah plagiarisme dan menyebabkan murid malas berfikir secara kritis. Oleh itu, guru dan ibu bapa berperanan membimbing murid agar memanfaatkan AI sebagai alat sokongan pembelajaran yang beretika, bukannya pengganti usaha sendiri.",
    questions: [
      "1. Berdasarkan petikan, nyatakan dua manfaat AI kepada murid dalam pembelajaran.",
      "2. Apakah risiko yang boleh berlaku jika murid menggunakan AI tanpa kawalan?",
      "3. Pada pendapat anda, bagaimanakah murid dapat menggunakan AI secara beretika semasa mengulang kaji untuk peperiksaan SPM? (KBAT)",
      "4. Adakah peranan guru akan digantikan sepenuhnya oleh AI pada masa hadapan? Berikan alasan anda. (KBAT)",
    ],
    usefulExpressions: [
      "Dalam meniti arus kemodenan ini...",
      "Namun demikian, kita harus sedar bahawa...",
      "Umpama pisau bermata dua",
      "Kalau tidak dipecahkan ruyung, manakan dapat sagunya",
      "Intihanya...",
    ],
    examinerFocus:
      "Tunjukkan kematangan pemikiran pada soalan 4 dengan membandingkan kelebihan teknologi dengan sentuhan emosi dan bimbingan nilai oleh guru.",
  },
  {
    id: "bm-ind-patriotisme",
    subject: "bm",
    subjectLabel: "Bahasa Melayu",
    paperCode: "1103/3",
    partLabel: "Bahagian A · Taksiran Individu",
    maxMarks: 40,
    prepSeconds: 180,
    speakSeconds: 240,
    langCode: "ms-MY",
    accent: "#e11d48",
    tint: "#fff1f2",
    title: "Memupuk Semangat Patriotisme & Perpaduan Kaum",
    theme: "Jati Diri, Patriotisme & Kewarganegaraan",
    stimulusPassage:
      "Malaysia terkenal di persada dunia sebagai negara berbilang kaum yang hidup aman dan harmoni. Semangat patriotisme bukan sekadar mengibarkan Jalur Gemilang pada bulan Ogos, malah merangkumi rasa cinta akan tanah air, menghormati Perlembagaan Persekutuan, serta memartabatkan bahasa kebangsaan. Aktiviti kokurikulum di sekolah, sukan komuniti, dan sambutan perayaan pelbagai kaum merupakan wadah terbaik untuk merapatkan jurang antara kaum. Generasi muda perlu menghargai pengorbanan pejuang kemerdekaan agar nikmat keharmonian ini tidak pudar ditelan zaman.",
    questions: [
      "1. Menurut petikan, apakah maksud sebenar semangat patriotisme?",
      "2. Nyatakan aktiviti yang dapat merapatkan hubungan antara kaum berdasarkan petikan.",
      "3. Mengapakah penghayatan sejarah tanah air penting untuk memupuk jati diri remaja hari ini? (KBAT)",
      "4. Sebagai murid Tingkatan 5, apakah peranan anda untuk mengekalkan keharmonian kaum di media sosial? (KBAT)",
    ],
    usefulExpressions: [
      "Di mana bumi dipijak, di situ langit dijunjung",
      "Bersatu kita teguh, bercerai kita roboh",
      "Bulat air kerana pembetung, bulat manusia kerana muafakat",
      "Sehubungan dengan itu...",
      "Akhir kalam...",
    ],
    examinerFocus:
      "Sebut istilah tepat seperti 'Jalur Gemilang', 'Perlembagaan Persekutuan', dan berikan contoh konkrit perpaduan harian di sekolah.",
  },
  {
    id: "bm-kump-pelancongan",
    subject: "bm",
    subjectLabel: "Bahasa Melayu",
    paperCode: "1103/3",
    partLabel: "Bahagian B · Taksiran Kumpulan",
    maxMarks: 30,
    prepSeconds: 120,
    speakSeconds: 240,
    langCode: "ms-MY",
    accent: "#be123c",
    tint: "#fff1f2",
    title: "Memajukan Industri Eko-Pelancongan Malaysia",
    theme: "Pelancongan & Ekonomi",
    mindMapCenter: "Langkah Memajukan Eko-Pelancongan Malaysia",
    mindMapNodes: [
      "Promosi digital & media sosial",
      "Pemeliharaan flora & fauna semula jadi",
      "Kemudahan pengangkutan & inap desa",
      "Peranan masyarakat setempat & budaya mesra",
    ],
    questions: [
      "1. Bentangkan sekurang-kurangnya dua langkah utama untuk menarik pelancong ke destinasi eko-pelancongan Malaysia (seperti Taman Negara, Pulau Sipadan, atau Gunung Kinabalu).",
      "2. Bagaimanakah kita menyeimbangkan keuntungan ekonomi pelancongan dengan pemeliharaan alam sekitar?",
      "3. Buat satu rumusan bernas tentang kepentingan eko-pelancongan kepada negara.",
    ],
    usefulExpressions: [
      "Selamat sejahtera kepada rakan-rakan sekalian...",
      "Saya bersetuju dengan pandangan itu, namun ingin saya tambah...",
      "Sambil menyelam minum air",
      "Tak kenal maka tak cinta",
      "Kesimpulannya, kerjasama semua pihak amat penting...",
    ],
    examinerFocus:
      "Dalam Bahagian B, gunakan ungkapan interaksi kumpulan yang sopan, hujah tersusun dengan contoh destinasi Malaysia yang sahih, dan akhiri dengan kesimpulan padat.",
  },
  {
    id: "bm-kump-keselamatan-siber",
    subject: "bm",
    subjectLabel: "Bahasa Melayu",
    paperCode: "1103/3",
    partLabel: "Bahagian B · Taksiran Kumpulan",
    maxMarks: 30,
    prepSeconds: 120,
    speakSeconds: 240,
    langCode: "ms-MY",
    accent: "#be123c",
    tint: "#fff1f2",
    title: "Menangani Ancaman Penipuan & Buli Siber dalam Kalangan Remaja",
    theme: "Keselamatan & Media Sosial",
    mindMapCenter: "Cara Melindungi Remaja daripada Ancaman Siber",
    mindMapNodes: [
      "Literasi digital & etika dalam talian",
      "Pemantauan prihatin oleh ibu bapa",
      "Penguatkuasaan undang-undang tegas",
      "Tindakan bijak remaja (kata laluan & lapor)",
    ],
    questions: [
      "1. Huraikan dua ancaman siber yang sering menimpa remaja di Malaysia dan kesannya.",
      "2. Bincangkan peranan ibu bapa dan sekolah untuk membendung gejala buli siber.",
      "3. Pada pendapat anda, apakah langkah paling berkesan yang boleh dimulakan oleh remaja sendiri hari ini?",
    ],
    usefulExpressions: [
      "Izinkan saya memulakan perbincangan kita pada hari ini...",
      "Di samping itu, tidak kurang pentingnya...",
      "Sediakan payung sebelum hujan",
      "Biar lambat asalkan selamat",
      "Sebagai penutup bicara...",
    ],
    examinerFocus:
      "Beri contoh realistik (pautan pancingan data / phishing, maklumat peribadi, buli komen) dan cadangkan tindakan praktikal yang jelas.",
  },

  // ================= ENGLISH · 1119/3 (CEFR) =================
  {
    id: "eng-p1-daily-life",
    subject: "english",
    subjectLabel: "English",
    paperCode: "1119/3",
    partLabel: "Part 1 · Interview",
    maxMarks: 24,
    prepSeconds: 30,
    speakSeconds: 120,
    langCode: "en-GB",
    accent: "#0284c7",
    tint: "#f0f9ff",
    title: "Daily Routines, Free Time & Future Ambitions",
    theme: "People & Culture",
    questions: [
      "1. What do you usually do to relax after a busy day at school?",
      "2. Tell me about a hobby or co-curricular activity you enjoy and why you chose it.",
      "3. How do you balance preparing for SPM with spending time with family and friends?",
      "4. What career or field of study would you like to pursue after SPM, and what sparked your interest in it?",
    ],
    usefulExpressions: [
      "In my free time, I usually unwind by...",
      "What appeals to me most about it is...",
      "To strike a healthy balance, I...",
      "Looking ahead, I aspire to...",
    ],
    examinerFocus:
      "Avoid one-word answers! Extend every answer with 2–3 natural sentences using a reason ('because...'), an example ('for instance...'), and varied tenses.",
  },
  {
    id: "eng-p2-memorable-event",
    subject: "english",
    subjectLabel: "English",
    paperCode: "1119/3",
    partLabel: "Part 2 · Individual Long-Turn",
    maxMarks: 24,
    prepSeconds: 60,
    speakSeconds: 120,
    langCode: "en-GB",
    accent: "#0284c7",
    tint: "#f0f9ff",
    title: "A Memorable School Event or Competition",
    theme: "People & Culture",
    cuePoints: [
      "What the event or competition was and when it took place",
      "Who participated with you and how you prepared",
      "What made the experience unforgettable",
      "Why school events are important for students",
    ],
    questions: [
      "Main Task (1–2 minutes): Talk about a memorable school event or competition you took part in, covering all 4 points on the cue card above.",
      "Follow-up Question: Would you encourage younger students to join similar school activities? Why?",
    ],
    usefulExpressions: [
      "I'd like to talk about an unforgettable experience when...",
      "In the weeks leading up to the event, we...",
      "What stood out most for me was...",
      "All in all, it taught me the value of teamwork and resilience.",
    ],
    examinerFocus:
      "Use past tenses accurately (past simple & past continuous), cover ALL 4 bullet points smoothly with discourse markers, and aim for 120–180 spoken words.",
  },
  {
    id: "eng-p2-inspiring-person",
    subject: "english",
    subjectLabel: "English",
    paperCode: "1119/3",
    partLabel: "Part 2 · Individual Long-Turn",
    maxMarks: 24,
    prepSeconds: 60,
    speakSeconds: 120,
    langCode: "en-GB",
    accent: "#0284c7",
    tint: "#f0f9ff",
    title: "A Person Who Inspires You Most",
    theme: "People & Culture",
    cuePoints: [
      "Who this person is and how you know them",
      "What admirable qualities or achievements they have",
      "A specific moment when they inspired or helped you",
      "How you hope to follow their example in the future",
    ],
    questions: [
      "Main Task (1–2 minutes): Describe a person who inspires you greatly, addressing all 4 bullet points.",
      "Follow-up Question: Do you think young people today need real-life role models more than online influencers?",
    ],
    usefulExpressions: [
      "Someone I deeply admire is...",
      "What sets them apart is their unwavering dedication to...",
      "A defining moment I will always remember is when...",
      "Because of their influence, I strive to...",
    ],
    examinerFocus:
      "Showcase B2/C1 personality vocabulary (resilient, compassionate, selfless, persevering) instead of repeating 'good' or 'nice'.",
  },
  {
    id: "eng-p2-tech-study",
    subject: "english",
    subjectLabel: "English",
    paperCode: "1119/3",
    partLabel: "Part 2 · Individual Long-Turn",
    maxMarks: 24,
    prepSeconds: 60,
    speakSeconds: 120,
    langCode: "en-GB",
    accent: "#0284c7",
    tint: "#f0f9ff",
    title: "Using Digital Tools & AI Responsibly for Revision",
    theme: "Science & Technology",
    cuePoints: [
      "What digital device or study app you use most often",
      "How it helps you improve your studies",
      "One challenge or distraction you face while using it",
      "How students can stay disciplined when studying online",
    ],
    questions: [
      "Main Task (1–2 minutes): Talk about how you use technology to help with your revision, covering all 4 cue card points.",
      "Follow-up Question: Do you prefer studying from printed textbooks or digital apps? Why?",
    ],
    usefulExpressions: [
      "One indispensable tool in my daily revision is...",
      "Not only does it save time, but it also...",
      "Admittedly, a major pitfall is getting sidetracked by...",
      "To stay focused, I make it a habit to...",
    ],
    examinerFocus:
      "Use balanced contrast connectors ('Although...', 'On the other hand...', 'Admittedly...') to boost your Communicative Competence band.",
  },
  {
    id: "eng-p3-environment",
    subject: "english",
    subjectLabel: "English",
    paperCode: "1119/3",
    partLabel: "Part 3 · Extended Discussion (Mind-Map)",
    maxMarks: 24,
    prepSeconds: 60,
    speakSeconds: 180,
    langCode: "en-GB",
    accent: "#0369a1",
    tint: "#f0f9ff",
    title: "How Teenagers Can Help Protect the Environment",
    theme: "Health & Environment",
    mindMapCenter: "How can teenagers protect the environment?",
    mindMapNodes: [
      "Bring reusable bottles & containers",
      "Save electricity & water at home",
      "Join school recycling & tree-planting drives",
      "Use public transport, walk, or cycle",
      "Raise awareness on social media",
    ],
    questions: [
      "1. Discuss at least 3 ideas from the mind-map above, explaining how each action helps the planet.",
      "2. Decision Question: Which of these ways do you think is the MOST effective for Malaysian teenagers? Justify your choice.",
      "3. HOTS Extension: In what ways can governments and schools work together to make green habits easier for young people?",
    ],
    usefulExpressions: [
      "Let's start by looking at...",
      "Another compelling point worth considering is...",
      "Weighing all the options, I firmly believe the most impactful approach is...",
      "In the long run, small daily habits create lasting change.",
    ],
    examinerFocus:
      "In Part 3, don't just list the 5 bubbles — evaluate pros/cons, explicitly state and justify your final decision, and answer the deeper HOTS question with concrete examples.",
  },
  {
    id: "eng-p3-career-choices",
    subject: "english",
    subjectLabel: "English",
    paperCode: "1119/3",
    partLabel: "Part 3 · Extended Discussion (Mind-Map)",
    maxMarks: 24,
    prepSeconds: 60,
    speakSeconds: 180,
    langCode: "en-GB",
    accent: "#0369a1",
    tint: "#f0f9ff",
    title: "Factors to Consider When Choosing a Future Career",
    theme: "Consumerism & Financial Awareness",
    mindMapCenter: "What should students consider when choosing a career?",
    mindMapNodes: [
      "Personal passion & strengths",
      "Salary & financial stability",
      "Future job demand & AI impact",
      "Work–life balance & wellbeing",
      "Contribution to society",
    ],
    questions: [
      "1. Discuss at least 3 factors from the mind-map and explain why each matters to SPM leavers.",
      "2. Decision Question: Which single factor is the MOST important in today's fast-changing world? Explain why.",
      "3. HOTS Extension: Should parents decide their children's university courses, or should students have the final say?",
    ],
    usefulExpressions: [
      "First and foremost, personal passion plays a pivotal role because...",
      "That said, we cannot overlook financial stability...",
      "On balance, I'd argue that the decisive factor is...",
      "Ultimately, open communication between parents and teenagers is key.",
    ],
    examinerFocus:
      "Aim for B2/C1 lexical precision ('pivotal', 'financial security', 'adaptability', 'fulfilling') and clear signposting between your discussion, decision, and extension answer.",
  },
];
