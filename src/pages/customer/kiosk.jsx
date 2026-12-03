import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Heart,
  Languages,
  Moon,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserRound,
  Volume2,
  X,
} from "lucide-react";
import { api, paise, parameters, send } from "../../services/api.js";
import { message, useKiosk, useMessages } from "../../store/kiosk.js";
import {
  Brand,
  Dialog,
  Empty,
  Failure,
  Field,
  Pager,
  Skeleton,
  defaultSettings,
  useLogout,
  useSession,
  useSettings,
  useTheme,
} from "../../components/ui/index.jsx";
import { sections, slides } from "../../constants/catalogue.js";
import { phrase, localName } from "../../utils/kiosk.js";
import { CustomerFeedback } from "../../components/common/feedback-controls.jsx";
import { StoreFooter } from "../../components/customer/store-footer.jsx";
import { ShowroomHero } from "../../components/customer/showroom-hero.jsx";
import { ProductCard } from "../../components/customer/product-card.jsx";
import { ProductDetail } from "../../components/customer/product-detail.jsx";
import { ShoppingPass } from "../../components/customer/shopping-pass.jsx";
import { consumeReminder, reminderEvent } from "../../hooks/login-reminder.js";
import { Cart } from "../../components/customer/cart.jsx";
import {
  SavedDrawer,
  savedKeys,
} from "../../components/customer/saved-drawer.jsx";
import { CustomerAccount } from "../../components/customer/customer-account.jsx";
import {
  classifySpokenTerms,
  VoiceSearch,
} from "../../components/customer/voice-search.jsx";
import { VoiceAssistant } from "../../features/voice-assistant.jsx";

const ShoppingLogin = lazy(() =>
  import("../../components/customer/shopping-login.jsx").then((module) => ({
    default: module.ShoppingLogin,
  })),
);
const ProductViewer = lazy(() => import("../../features/product-viewer.jsx"));

export function Kiosk() {
  const settingsQuery = useSettings();
  const settings = settingsQuery.data || defaultSettings;
  const policy = settings.experience;
  const shopping = policy.mode === "shopping" && policy.shoppingBag;
  const showOffers = policy.prices && policy.offers;
  const session = useSession();
  const customer = session.data?.role === "Customer" ? session.data : null;
  const canBrowse =
    !!settingsQuery.data && (policy.guestBrowsing || !!customer);
  const profile = useKiosk((state) => state.profile);
  const cartCount = useKiosk((state) => state.cart.length);
  const ticket = useKiosk((state) => state.ticket),
    passCodes = useKiosk((state) => state.passCodes);
  const statuses = useQueries({
    queries: passCodes.map((code) => ({
      queryKey: ["catalog", "ticket", code],
      queryFn: () => api("/catalog/requests/" + code),
      refetchInterval: (query) =>
        ["completed", "expired", "cancelled"].includes(query.state.data?.status)
          ? false
          : 5000,
      refetchOnWindowFocus: true,
    })),
  });
  const ticketStatus = statuses.find(
    (status) => status.data?.code === ticket?.code,
  )?.data;
  const completed = statuses.some(
    (status) => status.data?.status === "completed",
  );
  const [intent, setIntent] = useState(null);
  const guestAllowed =
    policy.guestBrowsing && (!shopping || policy.guestShopping);

  const { set: themeSet, current: themeCurrent } = useTheme();
  const logout = useLogout();
  const [locale, setLocale] = useState(null);
  const language = locale || settings.locale;
  const t = (a, b) => phrase(language, a, b);
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [suggestions, setSuggestions] = useState(false);
  const [dialog, setDialog] = useState("");
  const [selected, setSelected] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [assistant, setAssistant] = useState(null);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroAutoplay, setHeroAutoplay] = useState(true);
  const reduced = useReducedMotion();
  const [category, setCategory] = useState("");
  const [sub, setSub] = useState("");
  const [mode, setMode] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [sort, setSort] = useState("featured");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [page, setPage] = useState(1);
  const results = useRef(null);
  const profileQueue = useRef(Promise.resolve());
  const profileVersion = useRef(0);
  useEffect(() => {
    if (
      !policy.promotions ||
      !policy.prices ||
      !policy.animations ||
      !policy.animationIntensity ||
      !heroAutoplay ||
      heroPaused ||
      reduced
    )
      return;
    const timer = setInterval(() => {
      if (!document.hidden) setSlide((value) => (value + 1) % slides.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [
    heroAutoplay,
    heroPaused,
    reduced,
    policy.promotions,
    policy.prices,
    policy.animations,
    policy.animationIntensity,
  ]);
  const categoriesQuery = useQuery({
    queryKey: ["catalog", "categories"],
    queryFn: () => api("/catalog/categories"),
    enabled: canBrowse,
  });
  const categories = categoriesQuery.data || [];
  const query = parameters({
    q: debounced,
    category,
    subcategory: sub,
    availability:
      policy.stockDisplay === "hide" && availability === "out"
        ? "all"
        : availability,
    mode: !showOffers && mode === "offers" ? "all" : mode,
    sort:
      (!policy.prices && sort.startsWith("price-")) ||
      ((!showOffers || mode !== "offers") && sort === "discount-desc")
        ? "featured"
        : sort,
    page,
    limit: 12,
    min: !policy.prices || min === "" ? "" : paise(min),
    max: !policy.prices || max === "" ? "" : paise(max),
  });
  const products = useQuery({
    queryKey: ["catalog", "products", query],
    queryFn: ({ signal }) => api("/catalog/products?" + query, { signal }),
    enabled: canBrowse,
  });
  const profileQuery = useQuery({
    queryKey: ["customer", customer?._id],
    queryFn: () => api("/customer/profile"),
    enabled: !!customer,
  });
  const saved = useQuery({
    queryKey: ["catalog", "saved", dialog, profile[dialog]],
    enabled:
      canBrowse && savedKeys.includes(dialog) && !!profile[dialog]?.length,
    queryFn: async () =>
      (
        await Promise.all(
          profile[dialog].map((id) =>
            api("/catalog/products/" + id).catch((error) => {
              if (error.status === 404) return null;
              throw error;
            }),
          ),
        )
      ).filter(Boolean),
  });
  useEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = "en";
    };
  }, [language]);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 220);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (profileQuery.data)
      useKiosk
        .getState()
        .setProfile({
          ...profileQuery.data,
          shoppingItems:
            profileQuery.data.shoppingItems ||
            profileQuery.data.shoppingList.map((product) => ({
              product,
              variant: "",
              quantity: 1000,
            })),
        });
  }, [profileQuery.data]);
  useEffect(() => {
    if (customer) useKiosk.getState().authorize(customer._id);
  }, [customer?._id]);
  const reset = async (signOut = false) => {
    setIntent(null);
    profileVersion.current++;
    setDialog("");
    setSelected(null);
    setViewer(null);
    setAssistant(null);
    setSearch("");
    setSuggestions(false);
    setCategory("");
    setSub("");
    setMode("all");
    setAvailability("all");
    setSort("featured");
    setMin("");
    setMax("");
    setPage(1);
    setLocale(null);
    setSlide(0);
    useKiosk.getState().reset();
    useMessages.setState({ items: [] });
    requestAnimationFrame(() => window.scrollTo(0, 0));
    if (signOut) await logout().catch(() => {});
  };
  useEffect(() => {
    const clear = () => void reset();
    window.addEventListener("smartmart-kiosk-reset", clear);
    return () => window.removeEventListener("smartmart-kiosk-reset", clear);
  }, []);
  useEffect(() => {
    if (completed && useKiosk.getState().passCodes.length) {
      void reset(true);
      message(
        t(
          "Sale completed. A new shopping session is ready.",
          "बिक्री पूरी हुई। नया खरीदारी सत्र तैयार है।",
        ),
        "billing",
      );
    }
  }, [completed]);
  useEffect(() => {
    const show = () => setDialog("login");
    window.addEventListener(reminderEvent, show);
    return () => window.removeEventListener(reminderEvent, show);
  }, []);
  useLayoutEffect(() => {
    useKiosk.setState({
      reminderBlocked: !!(dialog || selected || viewer || assistant),
    });
  }, [dialog, selected, viewer, assistant]);
  useEffect(() => {
    let last = Date.now();
    let renewed = 0;
    let renewalInFlight = false;
    const activity = () => {
      last = Date.now();
      if (customer && !renewalInFlight && last - renewed > 20000) {
        renewed = last;
        renewalInFlight = true;
        void send("/auth/activity")
          .catch((error) => {
            if (error.status === 401) void reset(true);
          })
          .finally(() => {
            renewalInFlight = false;
          });
      }
    };
    const events = ["pointerdown", "keydown", "scroll"];
    const timer = setInterval(() => {
      if (Date.now() - last >= settings.kioskMinutes * 60000) {
        last = Date.now();
        void reset(!!customer || !!useKiosk.getState().accountId);
      }
    }, 1000);
    events.forEach((event) =>
      window.addEventListener(event, activity, { passive: true }),
    );
    return () => {
      clearInterval(timer);
      events.forEach((event) => window.removeEventListener(event, activity));
    };
  }, [customer?._id, settings.kioskMinutes]);
  function saveProfile(next) {
    useKiosk.getState().setProfile(next);
    if (!customer || profileQuery.isPending) return;
    const version = profileVersion.current;
    profileQueue.current = profileQueue.current.then(async () => {
      if (version !== profileVersion.current) return;
      try {
        const payload = { ...next };
        if (!shopping) {
          delete payload.shoppingList;
          delete payload.shoppingItems;
        }
        await send("/customer/profile", payload, "PUT");
      } catch (error) {
        if (version === profileVersion.current) message(error.message, "error");
      }
    });
  }
  function updateProfile(key, id, mark = false) {
    const current = useKiosk.getState().profile;
    const prior = current[key];
    const value =
      id === null
        ? []
        : mark || !prior.includes(id)
          ? [id, ...prior.filter((item) => item !== id)].slice(
              0,
              mark ? 30 : 100,
            )
          : prior.filter((item) => item !== id);
    saveProfile({ ...current, [key]: value });
    if (key === "favourites" && id && value.includes(id))
      message(
        t("Added to favourites", "पसंदीदा में जोड़ा गया"),
        "favourite-added",
      );
  }
  function changeList(shoppingItems) {
    saveProfile({
      ...useKiosk.getState().profile,
      shoppingItems,
      shoppingList: [...new Set(shoppingItems.map((item) => item.product))],
    });
  }
  function addToList(product, variant, quantity) {
    const items = useKiosk.getState().profile.shoppingItems;
    const current = items.find(
      (item) => item.product === product && item.variant === variant,
    );
    const next = { product, variant, quantity };
    changeList(
      current
        ? items.map((item) => (item === current ? next : item))
        : [...items, next].slice(0, 100),
    );
    message(t("Shopping list updated.", "खरीदारी सूची अपडेट हो गई।"));
  }
  const closeDialog = () => {
    setIntent(null);
    setDialog("");
  };
  const openBag = () => setDialog(ticket && !cartCount ? "pass" : "cart");
  const addBag = async (selections, keepOpen = false) => {
    if (!shopping || !selections.length) return;
    const store = useKiosk.getState();
    if (!store.accountId && !guestAllowed) {
      setIntent(selections);
      setSelected(null);
      setDialog("login");
      consumeReminder();
      return;
    }
    const version = store.sessionVersion;
    const items = selections.map(({ product, variant, quantity }) => {
      const available = product.stock?.[variant || "base"] || 0;
      const existing =
        store.cart.find((row) => row.key === product._id + ":" + variant)
          ?.quantity || 0;
      return {
        product: product._id,
        variant,
        quantity: Math.min(available, existing + quantity),
      };
    });
    try {
      await send("/catalog/bag/validate", { items });
      if (useKiosk.getState().sessionVersion !== version) return;
      for (const { product, variant, quantity } of selections)
        useKiosk.getState().add(product, variant, quantity);
      setSelected(null);
      if (!keepOpen) closeDialog();
      message(t("Added to shopping bag", "बैग में जोड़ा गया"), "product-added");
    } catch (error) {
      if (useKiosk.getState().sessionVersion !== version) return;
      if (error.status === 401) {
        setIntent(selections);
        setSelected(null);
        setDialog("login");
      } else message(error.message, "error");
    }
  };
  const browse = (selectedMode) => {
    setMode(selectedMode === "offers" && !showOffers ? "all" : selectedMode);
    setPage(1);
    setTimeout(() => results.current?.scrollIntoView({ block: "start" }), 30);
  };
  const open = (product) => {
    if (policy.recentlyViewed)
      updateProfile("recentlyViewed", product._id, true);
    setSelected(product);
    setDialog("");
  };
  const searchValue = (value) => {
    setPage(1);
    setSearch(value);
    setSuggestions(!!value);
  };
  const offers = useQuery({
    queryKey: ["catalog", "home-offers"],
    queryFn: () =>
      api("/catalog/products?mode=offers&sort=discount-desc&limit=3"),
    enabled: canBrowse && showOffers,
  });
  const card = (product, collection) => (
    <ProductCard
      key={product._id}
      collection={collection}
      paused={!!(selected || viewer || dialog || assistant)}
      {...{ product, categories, settings }}
      locale={language}
      onOpen={open}
      onFavourite={(id) => updateProfile("favourites", id)}
      favourites={profile.favourites}
      onView={setViewer}
      onSpeak={speakProduct}
    />
  );
  const detail = useQuery({
    queryKey: ["catalog", "detail", selected?._id],
    queryFn: () => api("/catalog/products/" + selected._id),
    enabled: canBrowse && !!selected,
  });
  const heroPhoto = useQuery({
    queryKey: ["catalog", "hero-photo", policy.heroProduct],
    queryFn: () => api("/catalog/products/" + policy.heroProduct),
    enabled: canBrowse && !!policy.heroProduct,
    staleTime: 120000,
  });
  const visibleSaved =
    (dialog === "shoppingList" && shopping) ||
    (dialog === "recentlyViewed" && policy.recentlyViewed) ||
    (dialog === "favourites" && policy.favourites);
  useEffect(() => {
    if (!shopping)
      setDialog((value) =>
        ["cart", "shoppingList"].includes(value) ? "" : value,
      );
  }, [shopping]);
  const speakProduct = (product) =>
    setAssistant({
      product,
      category: categories.find((row) => row._id === product.category),
      store: settings,
    });
  const speakList = () =>
    setAssistant({
      shopping: profile.shoppingItems,
      count: profile.shoppingItems.length,
      store: settings,
    });
  const speakPage = () =>
    setAssistant({
      category: categories.find((row) => row._id === category),
      store: settings,
    });
  const activeCategory = categories.find((row) => row._id === category);
  return (
    <div
      className="kiosk"
      data-motion={
        policy.animations && !reduced && policy.animationIntensity > 0
          ? "on"
          : "off"
      }
    >
      <header className="kiosk-header">
        <div className="shell header-inner">
          <Link
            to="/"
            className="brand-link"
            onClick={() => {
              setSearch("");
              setDebounced("");
              setCategory("");
              setSub("");
              setMode("all");
              setPage(1);
              setMin("");
              setMax("");
              window.scrollTo(0, 0);
            }}
            aria-label={settings.name}
          >
            <Brand name={settings.name} logo={settings.logo} />
          </Link>
          <div className="search-wrap">
            <form
              className="search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                setSuggestions(false);
                browse("all");
              }}
            >
              <Search size={20} />
              <input
                aria-label={t("Search products", "उत्पाद खोजें")}
                placeholder={t(
                  "Search products, brands, and more…",
                  "उत्पाद, ब्रांड और अन्य चीज़ें खोजें…",
                )}
                value={search}
                onChange={(event) => searchValue(event.target.value)}
                onFocus={() => setSuggestions(!!search)}
                onBlur={() => setTimeout(() => setSuggestions(false), 150)}
              />
              {search && (
                <button
                  type="button"
                  aria-label={t("Clear search", "खोज साफ़ करें")}
                  onClick={() => searchValue("")}
                >
                  <X size={17} />
                </button>
              )}
              {policy.voiceSearch && canBrowse && (
                <VoiceSearch
                  locale={language}
                  onResult={(term) => {
                    const { group, query } = classifySpokenTerms(
                      term,
                      categories,
                    );
                    setCategory(group?.parent || group?._id || "");
                    setSub(group?.parent ? group._id : "");
                    searchValue(query);
                    setSuggestions(false);
                    browse("all");
                  }}
                />
              )}
            </form>
            {canBrowse &&
              suggestions &&
              debounced &&
              products.data?.items.length > 0 && (
                <div className="suggestions">
                  {products.data.items.slice(0, 5).map((product) => (
                    <button key={product._id} onClick={() => open(product)}>
                      <Search size={15} />
                      {localName(product, language)}
                      <ArrowDownRight size={14} />
                    </button>
                  ))}
                </div>
              )}
          </div>
          <nav
            className="header-actions"
            aria-label={t("Store controls", "दुकान नियंत्रण")}
          >
            <button
              className="top-button language"
              onClick={() => setLocale(language === "hi" ? "en" : "hi")}
              aria-label={t("Switch to Hindi", "Switch to English")}
            >
              <Languages size={18} />
              <span>{language === "hi" ? "हिन्दी" : "EN"}</span>
            </button>
            <button
              className="icon-button header-icon"
              aria-label={t("Change theme", "थीम बदलें")}
              onClick={() => setDialog("theme")}
            >
              <Sun size={19} className="sun-icon" />
              <Moon size={19} className="moon-icon" />
            </button>
            <CustomerFeedback
              defaults={settings.notificationDefaults}
              locale={language}
            />
            {policy.favourites && canBrowse && (
              <button
                className="icon-button header-icon header-favourites"
                aria-label={t("Favourites", "पसंदीदा")}
                onClick={() => setDialog("favourites")}
              >
                <Heart size={19} />
              </button>
            )}
            {customer ? (
              <button
                className="top-button account-button"
                aria-label={customer.name.split(" ")[0]}
                onClick={() => setDialog("profile")}
              >
                <UserRound size={19} />
                <span>{customer.name.split(" ")[0]}</span>
              </button>
            ) : (
              <Link
                className="top-button account-button"
                to="/login"
                state={{ language }}
                aria-label={t("Sign in", "साइन इन")}
              >
                <UserRound size={19} />
                <span>{t("Sign in", "साइन इन")}</span>
              </Link>
            )}
            {shopping && canBrowse && (
              <button
                className="bag-button"
                onClick={openBag}
                aria-label={t("Shopping bag", "खरीदारी बैग") + " " + cartCount}
              >
                <ShoppingBag size={19} />
                <span>{cartCount}</span>
              </button>
            )}
          </nav>
        </div>
      </header>
      {/* <div className="shell kiosk-session"><button className="text-button" onClick={()=>void reset(true)}><UserRoundPlus size={16}/>{t('New customer','नया ग्राहक')}</button></div> */}
      {canBrowse ? (
        <main className="shell space-y-8 pt-4 sm:space-y-10 sm:pt-6">
          <ShowroomHero
            {...{ policy, language, slide, setSlide, reduced, browse }}
            paused={heroPaused}
            setPaused={setHeroPaused}
            playing={heroAutoplay}
            setPlaying={setHeroAutoplay}
            photo={heroPhoto.data}
            onOpen={open}
          />
          <section
            id="categories"
            className="min-w-0 scroll-mt-36"
            aria-labelledby="categories-heading"
          >
            <div className="section-head">
              <div>
                <h2 id="categories-heading">
                  {t("Browse by category", "श्रेणी से देखें")}
                </h2>
                <p>
                  {t(
                    "Explore the collections in store.",
                    "दुकान के संग्रह देखें।",
                  )}
                </p>
              </div>
              <button
                className="text-button section-link"
                onClick={() => {
                  setCategory("");
                  setSub("");
                  browse("all");
                }}
              >
                {t("View all", "सब देखें")} <ArrowRight size={17} />
              </button>
            </div>
            {categoriesQuery.isPending ? (
              <Skeleton count={8} />
            ) : categoriesQuery.isError ? (
              <Failure query={categoriesQuery} />
            ) : categories.length ? (
              <div className="category-grid">
                {categories
                  .filter((category) => !category.parent)
                  .map((row) => (
                    <motion.button
                      initial={
                        policy.animations && !reduced
                          ? { opacity: 0, y: 8 }
                          : false
                      }
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      whileHover={policy.animations ? { y: -3 } : undefined}
                      whileTap={policy.animations ? { scale: 0.98 } : undefined}
                      key={row._id}
                      className={
                        "category-card color-" +
                        row.icon +
                        (category === row._id ? " active" : "")
                      }
                      aria-pressed={category === row._id}
                      onClick={() => {
                        setCategory(category === row._id ? "" : row._id);
                        setSub("");
                        browse("all");
                      }}
                    >
                      <img
                        src={row.image || "/media/" + row.icon + ".svg"}
                        alt=""
                        loading="lazy"
                      />
                      <strong>{localName(row, language)}</strong>
                    </motion.button>
                  ))}
              </div>
            ) : (
              <Empty
                title={t(
                  "Categories are coming soon",
                  "श्रेणियाँ जल्द आ रही हैं",
                )}
              />
            )}
          </section>
          {showOffers && !!offers.data?.items.length && (
            <section
              className="deals-section"
              id="offers"
              aria-labelledby="offers-heading"
            >
              <div className="section-head">
                <motion.h2
                  id="offers-heading"
                  initial={
                    !reduced && policy.animations ? { opacity: 0, y: 6 } : false
                  }
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                >
                  {t("Offers and deals", "ऑफ़र और सौदे")}
                </motion.h2>
                <button
                  className="text-button"
                  onClick={() => {
                    setCategory("");
                    setSub("");
                    searchValue("");
                    setAvailability("all");
                    browse("offers");
                  }}
                >
                  {t("See all offers", "सभी ऑफ़र देखें")}
                  <ArrowRight size={16} />
                </button>
              </div>
              <div
                className="product-grid showroom-grid"
                data-columns={policy.columns}
                data-size={policy.cardSize}
              >
                {offers.data.items.map((product) => card(product, "offers"))}
              </div>
            </section>
          )}
          <section
            id="products"
            ref={results}
            className="scroll-mt-36 lg:scroll-mt-24"
            aria-labelledby="browse-heading"
          >
            <div className="section-head">
              <div>
                {category && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setCategory("");
                      setSub("");
                      browse("all");
                    }}
                  >
                    <ArrowLeft size={16} />
                    {t("All categories", "सभी श्रेणियाँ")}
                  </button>
                )}
                <h2 id="browse-heading">
                  {activeCategory
                    ? localName(activeCategory, language)
                    : t("Discover products", "उत्पाद खोजें")}
                </h2>
                <p>
                  {products.data
                    ? products.data.total +
                      " " +
                      t(
                        products.data.total === 1
                          ? "product to explore"
                          : "products to explore",
                        "उत्पाद",
                      )
                    : t(
                        "Explore the in-store catalogue.",
                        "स्टोर कैटलॉग देखें।",
                      )}
                </p>
              </div>
              {policy.prices && (
                <button
                  className="secondary filter-button"
                  onClick={() => setDialog("filters")}
                >
                  <SlidersHorizontal size={17} />
                  {t("Filters", "फ़िल्टर")}
                  {(min || max) && <i />}
                </button>
              )}
            </div>
            <div className="catalog-toolbar">
              <div
                className="pills"
                aria-label={t("Product collections", "उत्पाद संग्रह")}
              >
                {sections
                  .filter(([key]) => showOffers || key !== "offers")
                  .map(([key, en, hi]) => (
                    <button
                      aria-pressed={mode === key}
                      className={mode === key ? "active" : ""}
                      key={key}
                      onClick={() => {
                        setMode(key);
                        setPage(1);
                        if (key !== "offers" && sort === "discount-desc")
                          setSort("featured");
                      }}
                    >
                      {key === "offers" && <Sparkles size={15} />} {t(en, hi)}
                    </button>
                  ))}
              </div>
              <label className="sort-control">
                <span>{t("Sort by", "क्रम")}</span>
                <select
                  aria-label={t("Sort products", "उत्पाद क्रमबद्ध करें")}
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="featured">
                    {t("Recommended", "सुझाए गए")}
                  </option>
                  <option value="new">{t("Newest", "सबसे नए")}</option>
                  <option value="trending">
                    {t("Most popular", "सबसे लोकप्रिय")}
                  </option>
                  {policy.prices && (
                    <>
                      <option value="price-asc">
                        {t("Price: low to high", "कम से अधिक कीमत")}
                      </option>
                      <option value="price-desc">
                        {t("Price: high to low", "अधिक से कम कीमत")}
                      </option>
                    </>
                  )}
                  {mode === "offers" && (
                    <option value="discount-desc">
                      {t("Highest discount", "सबसे अधिक छूट")}
                    </option>
                  )}
                  <option value="name">{t("Name", "नाम")}</option>
                </select>
                <ChevronDown size={15} />
              </label>
            </div>
            <div className="mb-4 max-w-60">
              <Field label={t("Availability", "उपलब्धता")}>
                <select
                  value={
                    policy.stockDisplay === "hide" && availability === "out"
                      ? "all"
                      : availability
                  }
                  onChange={(event) => {
                    setAvailability(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">{t("All products", "सभी उत्पाद")}</option>
                  <option value="in">{t("In stock", "स्टॉक में")}</option>
                  {policy.stockDisplay !== "hide" && (
                    <option value="out">
                      {t("Out of stock", "स्टॉक में नहीं")}
                    </option>
                  )}
                </select>
              </Field>
            </div>
            {mode === "offers" && showOffers && (
              <div className="mb-4 max-w-60">
                <Field label={t("Offer category", "ऑफ़र श्रेणी")}>
                  <select
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value);
                      setSub("");
                      setPage(1);
                    }}
                  >
                    <option value="">
                      {t("All categories", "सभी श्रेणियाँ")}
                    </option>
                    {categories
                      .filter((row) => !row.parent)
                      .map((row) => (
                        <option key={row._id} value={row._id}>
                          {localName(row, language)}
                        </option>
                      ))}
                  </select>
                </Field>
              </div>
            )}
            {category && (
              <div className="pills subcategories">
                {categories
                  .filter((row) => row.parent === category)
                  .map((row) => (
                    <button
                      key={row._id}
                      aria-pressed={row._id === sub}
                      className={row._id === sub ? "active" : ""}
                      onClick={() => {
                        setSub(sub === row._id ? "" : row._id);
                        setPage(1);
                      }}
                    >
                      {localName(row, language)}
                    </button>
                  ))}
              </div>
            )}
            {products.isPending ? (
              <Skeleton />
            ) : products.isError ? (
              <Failure query={products} />
            ) : products.data.items.length ? (
              <div
                className="product-grid showroom-grid"
                data-columns={policy.columns}
                data-size={policy.cardSize}
              >
                {products.data.items.map((product) =>
                  card(product, "catalogue"),
                )}
              </div>
            ) : (
              <Empty
                title={t("No products found", "कोई उत्पाद नहीं मिला")}
                description={t(
                  "Try a different search or adjust your filters.",
                  "दूसरी खोज या फ़िल्टर आज़माएं।",
                )}
                action={
                  <button
                    className="secondary"
                    onClick={() => {
                      setSearch("");
                      setCategory("");
                      setSub("");
                      setMin("");
                      setMax("");
                      setMode("all");
                      setPage(1);
                    }}
                  >
                    {t("Clear filters", "फ़िल्टर हटाएं")}
                  </button>
                }
              />
            )}
            <Pager
              page={page}
              pages={Math.ceil((products.data?.total || 0) / 12)}
              onPage={(next) => {
                setPage(next);
                results.current?.scrollIntoView({ block: "start" });
              }}
            />
          </section>
        </main>
      ) : (
        <main className="shell py-12">
          {settingsQuery.isPending ? (
            <Skeleton />
          ) : settingsQuery.isError ? (
            <Failure query={settingsQuery} />
          ) : (
            <Empty
              title={t("Welcome to the showroom", "शोरूम में आपका स्वागत है")}
              description={t(
                "Sign in to see the catalogue.",
                "कैटलॉग देखने के लिए साइन इन करें।",
              )}
              action={
                <Link className="primary" to="/login" state={{ language }}>
                  {t("Sign in", "साइन इन")}
                </Link>
              }
            />
          )}
        </main>
      )}
      {settings.branding?.showFooter === false && (
        <nav
          className="shell flex flex-wrap gap-2 py-4"
          aria-label={t("Additional controls", "अतिरिक्त नियंत्रण")}
        >
          {canBrowse && policy.recentlyViewed && (
            <button
              className="text-button"
              onClick={() => setDialog("recentlyViewed")}
            >
              {t("Recently viewed", "हाल ही में देखे गए")}
            </button>
          )}
          {canBrowse && shopping && (
            <button
              className="text-button"
              onClick={() => setDialog("shoppingList")}
            >
              {t("Shopping list", "खरीदारी सूची")}
            </button>
          )}
          {canBrowse && policy.favourites && (
            <button
              className="text-button min-[400px]:hidden"
              onClick={() => setDialog("favourites")}
            >
              {t("Favourites", "पसंदीदा")}
            </button>
          )}
          {policy.fullscreen && document.fullscreenEnabled && (
            <button
              className="text-button"
              onClick={() =>
                document.documentElement
                  .requestFullscreen()
                  .catch((error) => message(error.message, "error"))
              }
            >
              {t("Fullscreen", "पूर्ण स्क्रीन")}
            </button>
          )}
          <Link className="text-button" to="/admin/login">
            {t("Staff portal", "स्टाफ़ पोर्टल")}
          </Link>
        </nav>
      )}
      <StoreFooter
        {...{ settings, categories, canBrowse }}
        locale={language}
        hasOffers={showOffers && !!offers.data?.items.length}
        onCategory={(id) => {
          setCategory(id);
          setSub("");
          searchValue("");
          setAvailability("all");
          browse("all");
        }}
        onNavigate={(target) => {
          if (target === "home") {
            setCategory("");
            setSub("");
            searchValue("");
            setAvailability("all");
            setMode("all");
            window.scrollTo(0, 0);
          } else if (target === "categories")
            document
              .getElementById("categories")
              ?.scrollIntoView({ block: "start" });
          else if (target === "offers") {
            searchValue("");
            setCategory("");
            setSub("");
            setAvailability("all");
            browse("offers");
          } else {
            setCategory("");
            setSub("");
            searchValue("");
            setAvailability("all");
            browse("all");
          }
        }}
        onDialog={(target) =>
          target === "cart"
            ? openBag()
            : target === "fullscreen"
              ? (document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
                ).catch((error) => message(error.message, "error"))
              : setDialog(target)
        }
      />

      {selected && canBrowse && (
        <ProductDetail
          key={selected._id}
          product={detail.data || selected}
          {...{ categories, settings, profile }}
          locale={language}
          shopping={shopping}
          onAdd={(product, variant, quantity) =>
            void addBag([{ product, variant, quantity }])
          }
          toggle={updateProfile}
          addToList={addToList}
          onView={setViewer}
          onSpeak={speakProduct}
          onClose={() => setSelected(null)}
        />
      )}
      {shopping && canBrowse && dialog === "cart" && (
        <Cart
          {...{ settings, customer }}
          locale={language}
          onIssued={() => setDialog("pass")}
          onClose={closeDialog}
        />
      )}
      {dialog === "pass" && ticket && (
        <ShoppingPass
          {...{ ticket, settings }}
          status={ticketStatus}
          locale={language}
          onDone={closeDialog}
          onClose={closeDialog}
          onVoice={
            policy.voiceAssistant
              ? () => setAssistant({ ticket: true })
              : undefined
          }
        />
      )}
      {dialog === "login" && (
        <Suspense fallback={null}>
          <ShoppingLogin
            {...{ intent, settings }}
            allowGuest={guestAllowed && policy.allowContinueGuest}
            locale={language}
            onClose={closeDialog}
            onSuccess={() => {
              const selections = intent;
              closeDialog();
              if (selections) void addBag(selections);
            }}
          />
        </Suspense>
      )}
      {dialog === "profile" && customer && (
        <CustomerAccount
          shopping={shopping}
          customer={customer}
          onClose={() => setDialog("")}
          onLogout={() => reset(true)}
        />
      )}
      {dialog === "theme" && (
        <Dialog title={t("Appearance", "दिखावट")} onClose={() => setDialog("")}>
          <div className="grid gap-4">
            {[
              ["system", "System", "सिस्टम"],
              ["light", "Ivory Luxe", "आइवरी लक्स"],
              ["dark", "Royal Obsidian", "रॉयल ऑब्सिडियन"],
            ].map(([key, en, hi]) => (
              <button
                key={key}
                className={themeCurrent() === key ? "primary" : "secondary"}
                onClick={() => {
                  themeSet(key);
                  setDialog("");
                }}
              >
                {t(en, hi)}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {policy.prices && dialog === "filters" && (
        <Dialog
          title={t("Filter by price", "कीमत से फ़िल्टर करें")}
          onClose={() => setDialog("")}
        >
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              const low = values.get("min");
              const high = values.get("max");
              if (low !== "" && high !== "" && Number(low) > Number(high))
                return message(
                  t(
                    "Maximum must be greater than minimum.",
                    "अधिकतम कीमत न्यूनतम से अधिक होनी चाहिए।",
                  ),
                  "error",
                );
              setMin(low);
              setMax(high);
              setPage(1);
              setDialog("");
              results.current?.scrollIntoView();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={t("Minimum", "न्यूनतम")}
                name="min"
                type="number"
                min="0"
                step=".01"
                defaultValue={min}
              />
              <Field
                label={t("Maximum", "अधिकतम")}
                name="max"
                type="number"
                min="0"
                step=".01"
                defaultValue={max}
              />
            </div>
            <button className="primary">
              {t("Apply filters", "फ़िल्टर लगाएं")}
            </button>
          </form>
        </Dialog>
      )}
      {canBrowse && visibleSaved && (
        <SavedDrawer
          kind={dialog}
          locale={language}
          settings={settings}
          {...{ saved, profile, categories, changeList, updateProfile }}
          onAdd={(items) => addBag(items, true)}
          onOpen={open}
          onSpeak={policy.voiceAssistant ? speakList : undefined}
          onClose={() => setDialog("")}
        />
      )}
      {policy.voiceAssistant && canBrowse && (
        <button
          className="primary fixed bottom-4 left-4 z-30 size-12 rounded-full p-0 shadow-lg sm:right-4 sm:left-auto"
          title={t("Voice guide", "आवाज़ गाइड")}
          aria-label={t("Voice assistant", "आवाज़ सहायक")}
          onClick={speakPage}
        >
          <Volume2 size={21} />
        </button>
      )}
      {canBrowse && policy.viewer3D && viewer && (
        <Suspense fallback={null}>
          <ProductViewer
            key={viewer._id}
            product={viewer}
            {...{ categories }}
            locale={language}
            onClose={() => setViewer(null)}
          />
        </Suspense>
      )}
      {canBrowse && policy.voiceAssistant && assistant && (
        <VoiceAssistant
          context={{ ...assistant, store: settings }}
          initialLocale={language}
          onClose={() => setAssistant(null)}
        />
      )}
    </div>
  );
}
