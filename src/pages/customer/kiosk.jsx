import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link,useLocation,useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Heart,
  Headset,
  History,
  Languages,
  Moon,
  Receipt,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { api, imageFor, paise, parameters, send } from "../../services/api.js";
import { normalizeSearch } from "../../services/product-search.js";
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
import { phrase, localName, wholeUnit } from "../../utils/kiosk.js";
import { recentSearches, saveRecentSearches, useCompactStore, useStoreNavigation } from "../../hooks/store-app.js";
import { BackgroundMusicButton } from "../../components/customer/background-music.jsx";
import { StoreFooter } from "../../components/customer/store-footer.jsx";
import { ShowroomHero } from "../../components/customer/showroom-hero.jsx";
import { ProductCard } from "../../components/customer/product-card.jsx";
import { SearchHistory, StoreAppNav, StoreConnection } from "../../components/customer/store-app.jsx";
import { ProductDetail } from "../../components/customer/product-detail.jsx";
import { ShoppingPass } from "../../components/customer/shopping-pass.jsx";
import { consumeReminder, reminderEvent } from "../../hooks/login-reminder.js";
import { Cart } from "../../components/customer/cart.jsx";
import {
  SavedDrawer,
  savedKeys,
} from "../../components/customer/saved-drawer.jsx";
import { CustomerAccount } from "../../components/customer/customer-account.jsx";
import { MyBills,readRequestBills } from "../../components/customer/bills.jsx";
import {
  classifySpokenTerms,
  VoiceSearch,
} from "../../components/customer/voice-search.jsx";

const ShoppingLogin = lazy(() =>
  import("../../components/customer/shopping-login.jsx").then((module) => ({
    default: module.ShoppingLogin,
  })),
);
const ProductViewer = lazy(() => import("../../features/product-viewer.jsx"));
const ProductGallery = lazy(() => import("../../components/customer/product-gallery.jsx")
  .then((module) => ({ default: module.ProductGallery })));
const VoiceAssistant = lazy(() => import("../../features/voice-assistant.jsx")
  .then((module) => ({ default: module.VoiceAssistant })));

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
    passes = useKiosk((state) => state.passes);
  const statuses = useQueries({
    queries: passes.map((pass) => ({
      queryKey: ["catalog", "ticket", pass.code],
      queryFn: ({signal}) => readRequestBills(pass,signal),
      refetchInterval: (query) =>
        query.state.error?.status===404||["completed", "expired", "cancelled"].includes(query.state.data?.status)
          ? false
          : 5000,
      refetchOnWindowFocus: true,
    })),
  });
  const ticketStatus = statuses.find(
    (status) => status.data?.code === ticket?.code,
  )?.data;
  const completed = ticketStatus?.invoice;
  const announced=useRef('');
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
  const {state}=useLocation();
  const navigate=useNavigate();
  const [dialog, setDialog] = useState("");
  const [selected, setSelected] = useState(null);
  const [gallery, setGallery] = useState(null);
  const [footerInfo, setFooterInfo] = useState("");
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
  const searchInput = useRef(null);
  const [pastSearches, setPastSearches] = useState(recentSearches);
  const compact = useCompactStore();
  const depth = [dialog, selected, gallery, viewer, assistant, footerInfo].filter(Boolean).length;
  const { view, select: selectView } = useStoreNavigation(compact, depth, () => {
    if (assistant) setAssistant(null);
    else if (viewer) setViewer(null);
    else if (gallery) setGallery(null);
    else if (selected) setSelected(null);
    else if (footerInfo) setFooterInfo("");
    else { setDialog(""); setIntent(null); }
  });
  const home = view === "home";
  const searchView = view!=="categories"&&(!compact||view==="search");
  useEffect(() => {
    if (state?.customerDialog!=="sign-in"&&state?.customerDialog!=="register") return;
    navigate("/", { replace:true });
    setDialog(state.customerDialog);
  }, [navigate,state]);
  const [focusSearch, setFocusSearch] = useState(false);
  const profileQueue = useRef(Promise.resolve());
  const profileVersion = useRef(0);
  useEffect(() => {
    if (
      !home ||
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
    home,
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
  useEffect(()=>{
    if(!categoriesQuery.isSuccess)return;
    const rows=categoriesQuery.data;
    if(category&&!rows.some(row=>row._id===category&&!row.parent)){
      setCategory("");setSub("");setPage(1);
    }else if(sub&&!rows.some(row=>row._id===sub&&row.parent===category)){
      setSub("");setPage(1);
    }
  },[categoriesQuery.data,categoriesQuery.isSuccess,category,sub]);
  const terms=searchView?debounced:"";
  const searching=!!normalizeSearch(terms);
  const canLoadProducts=canBrowse&&view!=="categories";
  const filters={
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
    min: !policy.prices || min === "" ? "" : paise(min),
    max: !policy.prices || max === "" ? "" : paise(max),
  };
  const query=parameters({...filters,q:terms,page,limit:12});
  const remoteProducts = useQuery({
    queryKey: ["catalog","products",customer?._id||"guest",policy.prices,policy.stockDisplay,policy.offers,query],
    queryFn: ({ signal }) => api("/catalog/products?" + query, { signal }),
    enabled:canLoadProducts,
  });
  const waitingForTyping=searchView&&search.trim()!==debounced;
  const products=waitingForTyping?{isPending:true}:remoteProducts;
  const suggestedGroups=searching&&suggestions?categories.filter(group=>[group.name,group.nameHi].some(name=>normalizeSearch(name).startsWith(normalizeSearch(terms)))).slice(0,2):[];
  const profileQuery = useQuery({
    queryKey: ["customer", customer?._id],
    queryFn: () => api("/customer/profile"),
    enabled: !!customer&&!customer.shoppingOnly,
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
    setGallery(null);
    setFooterInfo("");
    setViewer(null);
    setAssistant(null);
    setSearch("");
    setPastSearches([]);
    saveRecentSearches([]);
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
    if (completed&&announced.current!==completed._id) {
      announced.current=completed._id;
      message(
        t(
          "Invoice ready.",
          "बिल तैयार है।",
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
      reminderBlocked: depth > 0,
    });
  }, [depth]);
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
    if (!customer || customer.shoppingOnly || profileQuery.isPending) return;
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
  useEffect(() => {
    if (view !== "search" || !focusSearch) return;
    searchInput.current?.focus({ preventScroll: true });
    setFocusSearch(false);
  }, [view, focusSearch]);
  const selectTab = (tab) => {
    if (tab === "cart") { openBag(); return; }
    if (tab === "account") { setDialog("app-account"); return; }
    if (tab === "search") {
      if (view === "search") { searchInput.current?.focus(); return; }
      setFocusSearch(true);
      setCategory("");
      setSub("");
      setMode("all");
    }
    if (tab === "home" && home) window.scrollTo(0, 0);
    selectView(tab);
  };
  const updateHistory = (values) => {
    setPastSearches(values);
    saveRecentSearches(values);
  };
  const rememberSearch = (value) => {
    const term = value.trim().slice(0, 100);
    if (term.length<2||/\d{7,}|@/.test(term))return;
    updateHistory([term, ...pastSearches.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, 6));
  };
  const chooseCategory = (id) => {
    if (view === "categories") selectView("home");
    const group=categories.find(row=>row._id===id);
    setCategory(group?.parent||(category===id&&!sub&&view!=="categories"?"":id));
    setSub(group?.parent?id:"");
    setSearch("");
    browse("all");
  };
  const openPhotos = (product, index) => {
    if (policy.recentlyViewed) updateProfile("recentlyViewed", product._id, true);
    setGallery({ product, index });
  };
  const quickAdd = (product) => {
    if (product.variants?.length || !wholeUnit(product.unit)) { open(product); return; }
    return addBag([{ product, variant: "", quantity: 1000 }]);
  };
  const offers = useQuery({
    queryKey: ["catalog", "home-offers"],
    queryFn: () =>
      api("/catalog/products?mode=offers&sort=discount-desc&limit=3"),
    enabled: canBrowse && showOffers && !compact,
  });
  const card = (product, collection, index) => (
    <ProductCard
      key={product._id}
      collection={collection}
      paused={!!(selected || gallery || viewer || dialog || assistant)}
      {...{ product, categories, settings }}
      locale={language}
      onOpen={open}
      compact={compact}
      onPhotos={openPhotos}
      onQuickAdd={shopping ? quickAdd : undefined}
      priority={compact && index < 2}
      onFavourite={(id) => updateProfile("favourites", id)}
      favourites={profile.favourites}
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
      data-app-layout={compact ? "compact" : undefined}
      data-app-view={compact ? view : undefined}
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
          <div className="search-wrap" hidden={!searchView}>
            <form
              className="search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                rememberSearch(search);
                setSuggestions(false);
                if (compact) searchInput.current?.blur();
                browse("all");
              }}
            >
              <Search size={20} />
              <input
                ref={searchInput}
                inputMode="search"
                enterKeyHint="search"
                maxLength={100}
                aria-label={t("Search products", "उत्पाद खोजें")}
                placeholder={t(
                  "Search products…",
                  "उत्पाद, ब्रांड और अन्य चीज़ें खोजें…",
                )}
                value={search}
                onChange={(event) => searchValue(event.target.value)}
                onFocus={() => setSuggestions(true)}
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
              !waitingForTyping && (products.data?.items.length||suggestedGroups.length)>0 && (
                <div className="suggestions">
                  {suggestedGroups.map(group=><button key={group._id} type="button" onClick={()=>{
                    setCategory(group.parent||group._id);setSub(group.parent?group._id:"");searchValue("");setSuggestions(false);
                  }}><Search size={16}/><span>{localName(group,language)} <small>{t("Category","श्रेणी")}</small></span><ArrowDownRight size={14}/></button>)}
                  {(products.data?.items.slice(0,5)||[]).map((product) => (
                      <button key={product._id} onClick={() => { rememberSearch(search); open(product); }}>
                      <img src={imageFor(product,categories)} alt="" width="36" height="36" loading="lazy"/>
                      <span>{localName(product, language)}</span>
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
            <BackgroundMusicButton/>
            <button type="button" className="icon-button header-icon" aria-label={t("Voice assistance","आवाज़ सहायक")}
              title={t("Voice assistance","आवाज़ सहायक")} disabled={!policy.voiceAssistant||!canBrowse} onClick={speakPage}><Headset size={19}/></button>
            {compact&&<button type="button" className="icon-button header-icon" aria-label={t("Open account","खाता खोलें")} onClick={()=>setDialog("app-account")}><UserRound size={19}/></button>}
            <button
              className="top-button language"
              onClick={() => setLocale(language === "hi" ? "en" : "hi")}
              aria-label={t("Switch to Hindi", "Switch to English")}
            >
              <Languages size={18} />
              <span>{language === "hi" ? "हिन्दी" : "EN"}</span>
            </button>
            <button
              className="icon-button header-icon header-theme"
              aria-label={t("Change theme", "थीम बदलें")}
              onClick={() => setDialog("theme")}
            >
              <Sun size={19} className="sun-icon" />
              <Moon size={19} className="moon-icon" />
            </button>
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
            ) : passes.length ? (
              <button type="button" className="top-button account-button" aria-label="Open account" onClick={() => setDialog("app-account")}>
                <UserRound size={19}/><span>{t("Account", "खाता")}</span>
              </button>
            ) : (
              <button
                type="button"
                className="top-button account-button"
                onClick={() => setDialog("sign-in")}
                aria-label={t("Sign in", "साइन इन")}
              >
                <UserRound size={19} />
                <span>{t("Sign in", "साइन इन")}</span>
              </button>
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
      <StoreConnection locale={language}/>
      {/* <div className="shell kiosk-session"><button className="text-button" onClick={()=>void reset(true)}><UserRoundPlus size={16}/>{t('New customer','नया ग्राहक')}</button></div> */}
      {canBrowse ? (
        <main className="shell store-main space-y-8 pt-4 sm:space-y-10 sm:pt-6">
          {compact && home && <button type="button" className="store-search-launch" onClick={() => selectTab("search")}>
            <Search size={19}/>{t("Search products", "उत्पाद खोजें")}
          </button>}
          {home && <ShowroomHero
            {...{ policy, language, slide, setSlide, reduced, browse }}
            paused={heroPaused}
            setPaused={setHeroPaused}
            playing={heroAutoplay}
            setPlaying={setHeroAutoplay}
            photo={heroPhoto.data}
            onOpen={open}
          />}
          {(home || view === "categories") && <section
            id="categories"
            className="min-w-0 scroll-mt-36"
            aria-labelledby="categories-heading"
          >
            <div className="section-head">
              <div>
                <h2 id="categories-heading">
                  {view === "categories" ? t("Categories", "श्रेणियाँ") : t("Browse by category", "श्रेणी से देखें")}
                </h2>
                <p>
                  {t(
                    "Explore the collections in store.",
                    "दुकान के संग्रह देखें।",
                  )}
                </p>
              </div>
              {view==="categories"?<button className="text-button section-link" onClick={()=>{selectView("home");window.scrollTo(0,0);}}>
                <ArrowLeft size={17}/> {t("Back to shopping","खरीदारी पर लौटें")}
              </button>:<button
                className="text-button section-link"
                onClick={() => selectView("categories")}
              >
                {t("View all categories", "सभी श्रेणियाँ देखें")} <ArrowRight size={17} />
              </button>}
            </div>
            {categoriesQuery.isPending ? (
              <Skeleton count={8} />
            ) : categoriesQuery.isError ? (
              <Failure query={categoriesQuery} />
            ) : categories.length ? (
              <div className="category-grid">
                {(view==="categories"?categories:categories.filter(row=>!row.parent).slice(0,8))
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
                        ((row.parent?sub:category) === row._id ? " active" : "")
                      }
                      aria-pressed={(row.parent?sub:category) === row._id}
                      onClick={() => chooseCategory(row._id)}
                    >
                      <img
                        src={row.image || "/media/" + (row.icon||categories.find(parent=>parent._id===row.parent)?.icon||"misc") + ".svg"}
                        alt=""
                        loading="lazy"
                      />
                      <strong>{localName(row, language)}</strong>
                      {row.parent&&<small>{localName(categories.find(parent=>parent._id===row.parent),language)}</small>}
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
          </section>}
          {searchView && !search && (compact?view==="search":suggestions) && <SearchHistory terms={pastSearches} locale={language}
            onSearch={(term) => { searchValue(term); rememberSearch(term); setSuggestions(false); browse("all"); }}
            onClear={() => updateHistory([])}/>}
          {/* {showOffers && !!offers.data?.items.length && (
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
          )} */}
          {view !== "categories" && <section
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
                <p aria-live={compact?"polite":undefined}>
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
              {(policy.prices || compact) && (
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
            <div className="desktop-availability mb-4 max-w-60">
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
            {searching&&products.data?.suggestion&&<p className="text-sm text-muted">{t("Did you mean","क्या आपका मतलब है")} <button type="button" className="text-button" onClick={()=>searchValue(products.data.suggestion)}>{products.data.suggestion}</button>?</p>}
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
                {products.data.items.map((product, index) =>
                  card(product, "catalogue", index),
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
          </section>}
          {compact && home && policy.recentlyViewed && !!profile.recentlyViewed.length && <button type="button" className="store-recent-link" onClick={() => setDialog("recentlyViewed")}>
            <History size={18}/>{t("Recently viewed", "हाल ही में देखे गए")} <ArrowRight size={16}/>
          </button>}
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
                <button type="button" className="primary" onClick={() => setDialog("sign-in")}>
                  {t("Sign in", "साइन इन")}
                </button>
              }
            />
          )}
        </main>
      )}
      {!compact && settings.branding?.showFooter === false && (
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
        compact={compact}
        info={footerInfo}
        onInfo={setFooterInfo}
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

      {compact && <StoreAppNav
        active={dialog === "cart" || dialog === "pass" ? "cart" : dialog === "app-account" || dialog === "profile" ? "account" : view}
        canBrowse={canBrowse}
        canShop={shopping}
        count={cartCount}
        locale={language}
        onSelect={selectTab}
      />}
      {gallery && canBrowse && <Suspense fallback={<Dialog title={localName(gallery.product, language)} fixedHeader className="store-gallery" onClose={() => setGallery(null)}>
        <Skeleton count={1}/>
      </Dialog>}>
        <ProductGallery key={gallery.product._id} product={gallery.product} index={gallery.index} {...{ categories, policy }}
          locale={language} onClose={() => setGallery(null)}
          onDetails={(product) => { setGallery(null); open(product); }} onView={setViewer}/>
      </Suspense>}
      {selected && canBrowse && (
        <ProductDetail
          key={selected._id}
          product={detail.data || selected}
          {...{ categories, settings, profile }}
          locale={language}
          shopping={shopping}
          compact={compact}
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
      {["login", "sign-in", "register"].includes(dialog) && (
        <Suspense fallback={null}>
          <ShoppingLogin
            settings={settings}
            initialView={dialog === "register" ? "register" : intent || dialog === "sign-in" ? "login" : "welcome"}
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
          settings={settings}
          customer={customer}
          onClose={() => setDialog("")}
          onLogout={() => reset(true)}
          onBills={()=>setDialog("bills")}
        />
      )}
      {dialog === "bills" && (
        <MyBills customer={customer} tickets={passes} statuses={statuses.map(query=>query.data)} settings={settings}
          onClose={closeDialog} onTicket={pass=>{useKiosk.getState().openTicket(pass);setDialog("pass");}}/>
      )}
      {dialog === "app-account" && (
        <Dialog fixedHeader title={t("Account", "खाता")} onClose={closeDialog}>
          <div className="store-account-actions">
            {customer
              ? <button type="button" className="primary" onClick={() => setDialog("profile")}><UserRound size={18}/>{customer.name}</button>
              : <button type="button" className="primary" onClick={() => setDialog("sign-in")}><UserRound size={18}/>{t("Sign in", "साइन इन")}</button>}
            <button type="button" className="secondary" onClick={()=>setDialog("bills")}><Receipt size={17}/>My Bills</button>
            {policy.favourites && canBrowse && <button type="button" className="secondary" onClick={() => setDialog("favourites")}>
              <Heart size={17}/>{t("Favourites", "पसंदीदा")}</button>}
            {policy.recentlyViewed && canBrowse && <button type="button" className="secondary" onClick={() => setDialog("recentlyViewed")}>
              <History size={17}/>{t("Recently viewed", "हाल ही में देखे गए")}</button>}
            {shopping && canBrowse && <button type="button" className="secondary" onClick={() => setDialog("shoppingList")}>
              <ShoppingBag size={17}/>{t("Shopping list", "खरीदारी सूची")}</button>}
            <button type="button" className="secondary" onClick={() => setDialog("theme")}><Sun size={17}/>{t("Change theme", "थीम बदलें")}</button>
            <button type="button" className="secondary" onClick={() => { setLocale(language === "hi" ? "en" : "hi"); closeDialog(); }}>
              <Languages size={17}/>{t("Switch to Hindi", "Switch to English")}</button>
            {canBrowse && <button type="button" className="secondary" onClick={() => void reset(true)}>
              <UserRound size={17}/>{t("New customer", "नया ग्राहक")}</button>}
            {policy.fullscreen && document.fullscreenEnabled && <button type="button" className="secondary" onClick={() => {
              closeDialog();
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen().catch(error => message(error.message, "error"));
            }}>{t("Fullscreen", "पूर्ण स्क्रीन")}</button>}
          </div>
        </Dialog>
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
      {(policy.prices || compact) && dialog === "filters" && (
        <Dialog
          title={compact ? t("Filters and sorting", "फ़िल्टर और क्रम") : t("Filter by price", "कीमत से फ़िल्टर करें")}
          fixedHeader={compact}
          onClose={() => setDialog("")}
        >
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              const low = values.get("min") ?? "";
              const high = values.get("max") ?? "";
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
              if (compact) {
                setSort(values.get("sort"));
                setAvailability(values.get("availability"));
              }
              setPage(1);
              setDialog("");
              results.current?.scrollIntoView();
            }}
          >
            {compact && <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Sort products", "उत्पाद क्रमबद्ध करें")}>
                <select name="sort" defaultValue={sort}>
                  <option value="featured">{t("Recommended", "सुझाए गए")}</option>
                  <option value="new">{t("Newest", "सबसे नए")}</option>
                  <option value="trending">{t("Most popular", "सबसे लोकप्रिय")}</option>
                  <option value="name">{t("Name", "नाम")}</option>
                  {policy.prices && <><option value="price-asc">{t("Price: low to high", "कम से अधिक कीमत")}</option>
                    <option value="price-desc">{t("Price: high to low", "अधिक से कम कीमत")}</option></>}
                  {mode === "offers" && <option value="discount-desc">{t("Highest discount", "सबसे अधिक छूट")}</option>}
                </select>
              </Field>
              <Field label={t("Availability", "उपलब्धता")}>
                <select name="availability" defaultValue={policy.stockDisplay === "hide" && availability === "out" ? "all" : availability}>
                  <option value="all">{t("All products", "सभी उत्पाद")}</option>
                  <option value="in">{t("In stock", "स्टॉक में")}</option>
                  {policy.stockDisplay !== "hide" && <option value="out">{t("Out of stock", "स्टॉक में नहीं")}</option>}
                </select>
              </Field>
            </div>}
            {policy.prices && <div className="grid gap-3 sm:grid-cols-2">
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
            </div>}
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
      {canBrowse && policy.voiceAssistant && assistant && <Suspense fallback={null}>
        <VoiceAssistant
          context={{ ...assistant, store: settings }}
          initialLocale={language}
          onClose={() => setAssistant(null)}
        />
      </Suspense>}
    </div>
  );
}
