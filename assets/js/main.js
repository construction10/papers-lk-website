(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const yearElement = $("#year");
  if (yearElement) yearElement.textContent = new Date().getFullYear();

  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");
  const siteHeader = $(".site-header");

  function setMobileMenu(open) {
    if (!menuToggle || !mainNav) return;
    mainNav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  if (menuToggle && mainNav) {
    menuToggle.setAttribute("aria-controls", "mainNav");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.addEventListener("click", () => setMobileMenu(!mainNav.classList.contains("open")));

    // Close the dropdown after navigation, without preventing native anchor behaviour.
    $$("#mainNav a").forEach(link => link.addEventListener("click", () => setMobileMenu(false)));

    document.addEventListener("click", event => {
      if (mainNav.classList.contains("open") && siteHeader && !siteHeader.contains(event.target)) {
        setMobileMenu(false);
      }
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && mainNav.classList.contains("open")) {
        setMobileMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 680) setMobileMenu(false);
    }, { passive: true });
  }

  // Animate each visible grapheme, including Sinhala/Tamil combined characters.
  function decorateNavigationLetters() {
    if (!mainNav) return;
    const segmenter = (typeof Intl !== "undefined" && Intl.Segmenter)
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;

    $$("a", mainNav).forEach(link => {
      const label = link.textContent || "";
      if (link.dataset.motionLabel === label) return;
      const pieces = segmenter
        ? Array.from(segmenter.segment(label), item => item.segment)
        : Array.from(label);
      const fragment = document.createDocumentFragment();
      pieces.forEach((piece, index) => {
        const letter = document.createElement("span");
        letter.className = "nav-letter";
        letter.style.setProperty("--letter-index", String(index));
        letter.setAttribute("aria-hidden", "true");
        letter.textContent = piece;
        fragment.appendChild(letter);
      });
      link.replaceChildren(fragment);
      link.setAttribute("aria-label", label.trim());
      link.dataset.motionLabel = label;
    });
  }

  decorateNavigationLetters();

  // Same-site page transitions. Hash links remain native for predictable scrolling.
  const reduceMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  if (mainNav && !reduceMotion) {
    try {
      if (sessionStorage.getItem("papers-nav-enter") === "1") {
        sessionStorage.removeItem("papers-nav-enter");
        document.body.classList.add("page-transition-enter");
        document.body.addEventListener("animationend", event => {
          if (event.animationName === "papers-page-enter") document.body.classList.remove("page-transition-enter");
        }, { once: true });
      }
    } catch (_) {}

    mainNav.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (!link || !mainNav.contains(link)) return;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;

      let destination;
      try { destination = new URL(link.href, window.location.href); }
      catch (_) { return; }
      if (destination.origin !== window.location.origin) return;

      const currentPath = window.location.pathname.replace(/\/$/, "") || "/";
      const nextPath = destination.pathname.replace(/\/$/, "") || "/";
      if (currentPath === nextPath) return;

      event.preventDefault();
      setMobileMenu(false);
      link.classList.add("nav-is-activating");
      document.body.classList.add("page-transition-leave");
      try { sessionStorage.setItem("papers-nav-enter", "1"); } catch (_) {}
      window.setTimeout(() => window.location.assign(destination.href), 230);
    });
  }

  const translations = {
    en: {
      navHome:"Home",navResources:"Resources",navLevels:"O/L & A/L",navAbout:"About",navContact:"Contact",getStarted:"Explore",
      eyebrow:"SRI LANKA'S STUDY RESOURCE HUB",heroTitle:"Your next big<br> <em>success story</em>",heroDesc:"Everything you need to prepare smarter — past papers, model papers, notes and marking schemes, all in one place.",
      exploreResources:"Explore resources",discoverMore:"Discover more",freeForAll:"Free learning resources",madeForStudents:"Made for every Sri Lankan student",
      pastPapers:"PAST PAPERS",paperCaption:"Practice with confidence. Prepare for what matters.",browsePapers:"Browse papers",notes:"NOTES",notesCaption:"Clear notes for focused learning.",marking:"MARKING SCHEMES",markingCaption:"Understand answers and improve your score.",
      scrollToExplore:"SCROLL TO EXPLORE ↓",stripText:"YOUR STUDY JOURNEY, ALL IN ONE PLACE",choosePath:"CHOOSE YOUR PATH",levelsTitle:"Your goals. <em>Your resources.</em>",levelsDesc:"Find the right study materials for your next milestone.",
      ordinaryLevel:"ORDINARY LEVEL",advancedLevel:"ADVANCED LEVEL",resourcesWord:"Resources",olDesc:"Build strong foundations with papers, notes and revision materials.",alDesc:"Go deeper with subject-focused practice and exam preparation.",exploreOL:"Explore O/L resources",exploreAL:"Explore A/L resources",
      resourceLibrary:"THE RESOURCE LIBRARY",libraryTitle:"Everything to help you <em>get ahead.</em>",viewAll:"View all resources",searchPlaceholder:"Search papers, notes, subjects...",all:"All",papers:"Papers",markingShort:"Marking",
      demoNote:"These are sample cards for the frontend preview. Real downloads will be connected through the admin panel and database.",
      whyPapers:"WHY PAPERS.LK",whyTitle:"A better way to <em>prepare.</em>",whyDesc:"Less time searching. More time learning. PAPERS.LK brings useful study resources together in a clean, student-friendly space.",
      startLearning:"Start learning",benefit1Title:"Easy to find",benefit1Desc:"Browse by exam level, subject, year and resource type.",benefit2Title:"Free access",benefit2Desc:"Study resources are open for students to explore.",benefit3Title:"Made for students",benefit3Desc:"A simple experience designed around your learning journey.",
      footerDesc:"Your learning journey deserves the right resources. Let's make every study session count.",quickLinks:"QUICK LINKS",contact:"CONTACT",rights:"All rights reserved.",footerLine:"BUILT FOR THE NEXT GENERATION."
    },
    si: {
      navHome:"මුල් පිටුව",navResources:"අධ්‍යයන සම්පත්",navLevels:"සා/පෙළ හා උ/පෙළ",navAbout:"අප ගැන",navContact:"සම්බන්ධ වන්න",getStarted:"සොයන්න",
      eyebrow:"ශ්‍රී ලංකාවේ අධ්‍යයන සම්පත් මධ්‍යස්ථානය",heroTitle:"ඔබේ ජයග්‍රහණයේ<br> <em>ආරම්භය මෙතැනයි</em>",heroDesc:"විභාගයට සූදානම් වීමට අවශ්‍ය පසුගිය ප්‍රශ්න පත්‍ර, ආදර්ශ ප්‍රශ්න පත්‍ර, සටහන් සහ ලකුණු දීමේ පටිපාටි එකම තැනකින්.",
      exploreResources:"සම්පත් සොයන්න",discoverMore:"තවත් දැනගන්න",freeForAll:"නොමිලේ අධ්‍යයන සම්පත්",madeForStudents:"සෑම ශ්‍රී ලාංකික සිසුවෙකු වෙනුවෙන්ම",
      pastPapers:"පසුගිය ප්‍රශ්න පත්‍ර",paperCaption:"විශ්වාසයෙන් පුහුණු වන්න. සාර්ථකත්වයට සූදානම් වන්න.",browsePapers:"ප්‍රශ්න පත්‍ර බලන්න",notes:"සටහන්",notesCaption:"පහසුවෙන් ඉගෙනීමට පැහැදිලි සටහන්.",marking:"ලකුණු දීමේ පටිපාටි",markingCaption:"පිළිතුරු තේරුම්ගෙන ලකුණු වැඩි කරගන්න.",
      scrollToExplore:"තවත් පහළට යන්න ↓",stripText:"ඔබේ අධ්‍යයන ගමනට අවශ්‍ය සියල්ල එකම තැනක",choosePath:"ඔබේ මට්ටම තෝරන්න",levelsTitle:"ඔබේ ඉලක්ක. <em>ඔබේ සම්පත්.</em>",levelsDesc:"ඔබේ ඊළඟ කඩඉමට ගැළපෙන අධ්‍යයන ද්‍රව්‍ය සොයාගන්න.",
      ordinaryLevel:"සාමාන්‍ය පෙළ",advancedLevel:"උසස් පෙළ",resourcesWord:"සම්පත්",olDesc:"ප්‍රශ්න පත්‍ර, සටහන් සහ පුනරීක්ෂණ ද්‍රව්‍ය සමඟ ශක්තිමත් පදනමක් ගොඩනගන්න.",alDesc:"විෂය අනුව පුහුණුව සහ විභාග සූදානම තවත් ඉහළට ගෙන යන්න.",exploreOL:"සා/පෙළ සම්පත් බලන්න",exploreAL:"උ/පෙළ සම්පත් බලන්න",
      resourceLibrary:"අධ්‍යයන සම්පත් එකතුව",libraryTitle:"ඔබේ ඉදිරි ගමනට <em>අත්වැලක්.</em>",viewAll:"සියලු සම්පත් බලන්න",searchPlaceholder:"ප්‍රශ්න පත්‍ර, සටහන්, විෂය සොයන්න...",all:"සියල්ල",papers:"ප්‍රශ්න පත්‍ර",markingShort:"ලකුණු පටිපාටි",
      demoNote:"මේවා දැනට වෙබ් අඩවියේ පෙරදසුන සඳහා යොදා ඇති ආදර්ශ කාඩ්පත්ය. සැබෑ බාගත කිරීම් පසුව Admin Panel සහ Database එකට සම්බන්ධ කරනු ඇත.",
      whyPapers:"PAPERS.LK තෝරාගන්නේ ඇයි?",whyTitle:"විභාගයට සූදානම් වීමේ <em>නව ක්‍රමයක්.</em>",whyDesc:"සෙවීමට අඩු කාලයක්. ඉගෙනීමට වැඩි කාලයක්. අවශ්‍ය අධ්‍යයන සම්පත් සරල, සිසුන්ට හිතකර ස්ථානයකින්.",
      startLearning:"ඉගෙනීම අරඹන්න",benefit1Title:"පහසුවෙන් සොයාගන්න",benefit1Desc:"විභාග මට්ටම, විෂය, වර්ෂය සහ සම්පත් වර්ගය අනුව සොයන්න.",benefit2Title:"නොමිලේ ප්‍රවේශය",benefit2Desc:"සිසුන්ට අධ්‍යයන සම්පත් නොමිලේ පිරික්සිය හැක.",benefit3Title:"සිසුන් වෙනුවෙන් නිර්මාණය කර ඇත",benefit3Desc:"ඔබේ අධ්‍යයන ගමනට ගැළපෙන සරල අත්දැකීමක්.",
      footerDesc:"ඔබේ අධ්‍යයන ගමනට නිවැරදි සම්පත් ලබාදීම අපේ අරමුණයි.",quickLinks:"ඉක්මන් සබැඳි",contact:"සම්බන්ධතා",rights:"සියලු හිමිකම් ඇවිරිණි.",footerLine:"අනාගත පරපුර වෙනුවෙන්."
    },
    ta: {
      navHome:"முகப்பு",navResources:"கற்றல் வளங்கள்",navLevels:"சா/த & உ/த",navAbout:"எங்களைப் பற்றி",navContact:"தொடர்பு",getStarted:"ஆராய்க",
      eyebrow:"இலங்கையின் கல்வி வள மையம்",heroTitle:"உங்கள் வெற்றிப் பயணத்தின்<br> <em>தொடக்கம் இங்கே</em>",heroDesc:"கடந்தகால வினாத்தாள்கள், மாதிரி வினாத்தாள்கள், குறிப்புகள் மற்றும் மதிப்பீட்டுத் திட்டங்கள் — அனைத்தும் ஒரே இடத்தில்.",
      exploreResources:"வளங்களை ஆராய்க",discoverMore:"மேலும் அறிக",freeForAll:"இலவசக் கல்வி வளங்கள்",madeForStudents:"ஒவ்வொரு இலங்கை மாணவருக்காகவும்",
      pastPapers:"கடந்தகால வினாத்தாள்கள்",paperCaption:"நம்பிக்கையுடன் பயிற்சி செய்யுங்கள். வெற்றிக்குத் தயாராகுங்கள்.",browsePapers:"வினாத்தாள்களைப் பார்க்க",notes:"குறிப்புகள்",notesCaption:"கவனமாகக் கற்க தெளிவான குறிப்புகள்.",marking:"மதிப்பீட்டுத் திட்டங்கள்",markingCaption:"விடைகளைப் புரிந்து மதிப்பெண்களை மேம்படுத்துங்கள்.",
      scrollToExplore:"மேலும் பார்க்க கீழே செல்லவும் ↓",stripText:"உங்கள் கற்றல் பயணத்திற்கான அனைத்தும் ஒரே இடத்தில்",choosePath:"உங்கள் பாதையைத் தேர்ந்தெடுக்கவும்",levelsTitle:"உங்கள் இலக்குகள். <em>உங்கள் வளங்கள்.</em>",levelsDesc:"உங்கள் அடுத்த இலக்கிற்கான சரியான கற்றல் பொருட்களைக் கண்டறியுங்கள்.",
      ordinaryLevel:"சாதாரண தரம்",advancedLevel:"உயர்தரம்",resourcesWord:"வளங்கள்",olDesc:"வினாத்தாள்கள், குறிப்புகள் மற்றும் மீளாய்வுப் பொருட்களுடன் வலுவான அடித்தளத்தை உருவாக்குங்கள்.",alDesc:"பாடவாரியான பயிற்சி மற்றும் பரீட்சைத் தயாரிப்பை மேம்படுத்துங்கள்.",exploreOL:"சா/த வளங்களைப் பார்க்க",exploreAL:"உ/த வளங்களைப் பார்க்க",
      resourceLibrary:"கல்வி வளத் தொகுப்பு",libraryTitle:"முன்னேற உதவும் <em>அனைத்தும்.</em>",viewAll:"அனைத்து வளங்களையும் பார்க்க",searchPlaceholder:"வினாத்தாள்கள், குறிப்புகள், பாடங்களைத் தேடுங்கள்...",all:"அனைத்தும்",papers:"வினாத்தாள்கள்",markingShort:"மதிப்பீடு",
      demoNote:"இவை இணையதள முன்னோட்டத்திற்கான மாதிரி அட்டைகள். உண்மையான பதிவிறக்கங்கள் பின்னர் நிர்வாகப் பலகை மற்றும் தரவுத்தளத்துடன் இணைக்கப்படும்.",
      whyPapers:"ஏன் PAPERS.LK?",whyTitle:"தயாராகும் <em>சிறந்த வழி.</em>",whyDesc:"தேடுவதற்கு குறைந்த நேரம். கற்பதற்கு அதிக நேரம். தேவையான கல்வி வளங்களை மாணவர்களுக்கு ஏற்ற ஒரே இடத்தில் பெறுங்கள்.",
      startLearning:"கற்கத் தொடங்குங்கள்",benefit1Title:"எளிதாகக் கண்டறியலாம்",benefit1Desc:"தரம், பாடம், ஆண்டு மற்றும் வள வகை அடிப்படையில் தேடுங்கள்.",benefit2Title:"இலவச அணுகல்",benefit2Desc:"மாணவர்கள் கல்வி வளங்களை இலவசமாகப் பார்வையிடலாம்.",benefit3Title:"மாணவர்களுக்காக",benefit3Desc:"உங்கள் கற்றல் பயணத்திற்காக வடிவமைக்கப்பட்ட எளிய அனுபவம்.",
      footerDesc:"உங்கள் கற்றல் பயணத்திற்கு சரியான வளங்களை வழங்குவதே எங்கள் நோக்கம்.",quickLinks:"விரைவு இணைப்புகள்",contact:"தொடர்பு",rights:"அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.",footerLine:"அடுத்த தலைமுறைக்காக உருவாக்கப்பட்டது."
    }
  };

  const languageSelect = $("#languageSelect");
  function setLanguage(lang) {
    const dict = translations[lang] || translations.en;
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach(el => {
      const key = el.dataset.i18n;
      if (dict[key]) el.innerHTML = dict[key];
    });
    $$("[data-i18n-placeholder]").forEach(el => {
      const key = el.dataset.i18nPlaceholder;
      if (dict[key]) el.placeholder = dict[key];
    });
    decorateNavigationLetters();
    if (languageSelect) languageSelect.value = lang;
    try { localStorage.setItem("papers-language", lang); } catch (_) {}
  }
  languageSelect?.addEventListener("change", e => setLanguage(e.target.value));
  try { setLanguage(localStorage.getItem("papers-language") || "en"); } catch (_) { setLanguage("en"); }

  // Static preview pages use this filter. Supabase-powered resource grids
  // are filtered by assets/js/public-resources.js after their live data loads.
  const search = $("#resourceSearch");
  const resourceGrid = $("#resourceGrid");
  if (search && resourceGrid && resourceGrid.dataset.live !== "supabase") {
    let activeFilter = "all";
    function filterCards() {
      const query = search.value.trim().toLowerCase();
      $$(".resource-card", resourceGrid).forEach(card => {
        const matchesType = activeFilter === "all" || card.dataset.type === activeFilter;
        const matchesText = !query || (`${card.dataset.search || ""} ${card.innerText}`).toLowerCase().includes(query);
        card.hidden = !(matchesType && matchesText);
      });
    }
    $$("#filters .filter").forEach(btn => btn.addEventListener("click", () => {
      $$("#filters .filter").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter;
      filterCards();
    }));
    search.addEventListener("input", filterCards);
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    $$(".reveal").forEach(el => observer.observe(el));
  } else {
    $$(".reveal").forEach(el => el.classList.add("visible"));
  }
})();