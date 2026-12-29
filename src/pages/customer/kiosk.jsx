import { monitorAction, monitorStoreRoute, watchStorefront } from "../../services/measurement.js";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useParams } from "react-router-dom";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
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
import { isCapacitorApp, readPublicCache, writePublicCache } from "../../services/runtime.js";
import { isStandaloneDisplay } from "../../services/platform.js";
import {
  AppDownloadDialog,
  DownloadAppButton,
  canDownloadAndroidApp,
  getAppDownloadLabel,
  isPromoDismissedThisSession,
  SmartphoneDownloadIcon,
  useAppReleaseInfo,
} from "../../components/customer/download-app-ui.jsx";
import { normalizeSearch } from "../../services/product-search.js";
import { registerSiaStorefront } from "../../store/sia.js";
import { storefrontAction } from "../../features/sia-storefront.js";
import { isActivePass, message, useKiosk, useMessages } from "../../store/kiosk.js";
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
  Select,
} from "../../components/ui/index.jsx";
import { sections, slides } from "../../constants/catalogue.js";
import { activeArtwork, useCreativeStorefront } from "../../hooks/creative.js";
import { activeSellingUnits, availableForUnit, effectiveUnitPolicy, localName, phrase, wholeUnit } from "../../utils/kiosk.js";
import { recentSearches, saveRecentSearches, useCompactStore, useStoreNavigation } from "../../hooks/store-app.js";
import { useAnimationQuality } from "../../hooks/use-animation-quality.js";
import { useStoreCatalogue } from "../../hooks/store-catalogue.js";
import { StepGuide } from "../../components/common/step-guide.jsx";
import { AnimatedSun, StoreSkeleton } from "../../components/customer/storefront-visuals.jsx";
import { BackgroundMusicButton } from "../../components/customer/background-music.jsx";
import { StoreFooter } from "../../components/customer/store-footer.jsx";
import { ShoppingSoundsButton, StoreHeaderMore } from "../../components/customer/store-header-more.jsx";
import { ShowroomHero } from "../../components/customer/showroom-hero.jsx";
import { CategoryArtwork } from "../../components/customer/category-artwork.jsx";
import "../../styles/storefront-editorial.css";
import { ProductCard } from "../../components/customer/product-card.jsx";
import { PullToRefresh } from "../../components/customer/pull-to-refresh.jsx";
import { tabMotionVariants } from "../../animations/motion-presets.js";
import { useAppMotion } from "../../components/customer/app-motion.jsx";
import { CatalogueLoadMore } from "../../components/customer/catalogue-load-more.jsx";
import { AppBackIcon, AppBillsIcon, AppFilterIcon, AppSearchIcon } from "../../components/customer/app-icons.jsx";
import { MobileScreenHeader } from "../../components/customer/mobile-screen.jsx";
import { SearchHistory, StoreAppNav, StoreConnection, StoreSearchInput, StoreSearchLaunch } from "../../components/customer/store-app.jsx";
import { consumeReminder, reminderEvent } from "../../hooks/login-reminder.js";
import {
  classifySpokenTerms,
  VoiceSearch,
} from "../../components/customer/voice-search.jsx";

const savedKeys = ["favourites", "recentlyViewed", "shoppingList"];
const readRequestBills = (ticket, signal) => api(
  "/catalog/requests/" + encodeURIComponent(ticket.code) + "/documents",
  { signal, headers: ticket.access ? { "X-Shopping-Access": ticket.access } : {} },
);
const ProductDetail = lazy(() =>
  import("../../components/customer/product-detail.jsx").then((module) => ({ default: module.ProductDetail })),
);
const Cart = lazy(() =>
  import("../../components/customer/cart.jsx").then((module) => ({ default: module.Cart })),
);
const ShoppingPass = lazy(() =>
  import("../../components/customer/shopping-pass.jsx").then((module) => ({ default: module.ShoppingPass })),
);
const SavedDrawer = lazy(() =>
  import("../../components/customer/saved-drawer.jsx").then((module) => ({ default: module.SavedDrawer })),
);
const CustomerAccount = lazy(() =>
  import("../../components/customer/customer-account.jsx").then((module) => ({ default: module.CustomerAccount })),
);
const MyBills = lazy(() =>
  import("../../components/customer/bills.jsx").then((module) => ({ default: module.MyBills })),
);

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

let newArrivalFlashPlayed = false;

export function Kiosk() {
  const { productId: linkedProductId } = useParams();
  const displayedLinkedProduct = useRef(false);
  const [newArrivalFlash, setNewArrivalFlash] = useState(() => !newArrivalFlashPlayed);
  useEffect(() => {
    if (!newArrivalFlash) return undefined;
    const timer = setTimeout(() => {
      newArrivalFlashPlayed = true;
      setNewArrivalFlash(false);
    }, 2300);
    return () => clearTimeout(timer);
  }, [newArrivalFlash]);
  const settingsQuery = useSettings();
  const settings = settingsQuery.data || defaultSettings;
  const promoEligible = !linkedProductId && canDownloadAndroidApp() && !isStandaloneDisplay();
  const promoRelease = useAppReleaseInfo(promoEligible);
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
          : Math.max(5000,Math.ceil(passes.length/8)*5000),
      refetchOnWindowFocus: true,
    })),
  });
  const ticketQuery = statuses[passes.findIndex((pass) => pass.code === ticket?.code)];
  const ticketStatus = ticketQuery?.data;
  const activePass = [...passes].reverse().find((pass) => {
    const liveData = statuses.find((s) => s.data?.code === pass.code)?.data;
    const status = liveData?.status ?? pass.status ?? "pending";
    return isActivePass(pass, status) && !liveData?.invoice;
  }) || null;
  const completed = ticketStatus?.invoice;
  const announced=useRef('');
  const [intent, setIntent] = useState(null);
  const guestAllowed =
    policy.guestBrowsing && (!shopping || policy.guestShopping);

  const { set: themeSet } = useTheme();
  const [themeRevision, setThemeRevision] = useState(0);
  const toggleTheme = () => {
    const apply = () => {
      themeSet(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
      setThemeRevision(value => value + 1);
    };
    if (quality.smoothScroll && !document.querySelector("dialog[open]") && typeof document.startViewTransition === "function") {
      const transition = document.startViewTransition(apply);
      transition.finished.catch(() => {});
    } else apply();
  };
  const logout = useLogout();
  const [locale, setLocale] = useState(null);
  const language = locale || settings.locale;
  const appDownloadLabel = getAppDownloadLabel(language);
  const t = (a, b) => phrase(language, a, b);
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [suggestions, setSuggestions] = useState(false);
  const [dialog, setDialog] = useState("");
  useEffect(() => {
    if (!promoEligible || !settingsQuery.isSuccess || isPromoDismissedThisSession()) return undefined;
    if (!promoRelease.data?.downloadUrl) return undefined;
    const timer = setTimeout(() => {
      setDialog((current) => current || "downloadApp");
    }, 3600);
    return () => clearTimeout(timer);
  }, [promoEligible, settingsQuery.isSuccess, promoRelease.data?.downloadUrl]);
  const [selected, setSelected] = useState(null);
  const dismissProduct = () => {
    if (linkedProductId) window.location.replace('/');
    else setSelected(null);
  };
  const [sharedRect, setSharedRect] = useState(null);
  const [gallery, setGallery] = useState(null);
  const [footerInfo, setFooterInfo] = useState("");
  const [viewer, setViewer] = useState(null);
  const [assistant, setAssistant] = useState(null);
  const quality = useAnimationQuality(policy);
  const kioskRef = useRef(null);
  const [heroPaused, setHeroPaused] = useState(false);
  const reduced = useReducedMotion();
  const [category, setCategory] = useState("");
  const [sub, setSub] = useState("");
  const [mode, setMode] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [sort, setSort] = useState("featured");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryPage, setCategoryPage] = useState(1);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === "undefined" ? 1280 : window.innerWidth,
  );
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const phone = viewportWidth < 600;
  const categoryPageSize = viewportWidth >= 1024 ? 20 : viewportWidth >= 640 ? 8 : 6;
  const results = useRef(null);
  const searchInput = useRef(null);
  const swipeNav = useRef(null);
  const queryClient = useQueryClient();
  const { profile: motionProfile } = useAppMotion();
  const [pastSearches, setPastSearches] = useState(recentSearches);
  const compact = useCompactStore();
  const depth = [dialog, !linkedProductId && selected, gallery, viewer, assistant, footerInfo].filter(Boolean).length;
  const { view, select: selectView } = useStoreNavigation(compact, depth, () => {
    if (assistant) setAssistant(null);
    else if (viewer) setViewer(null);
    else if (gallery) setGallery(null);
    else if (selected && !linkedProductId) dismissProduct();
    else if (footerInfo) setFooterInfo("");
    else { setDialog(""); setIntent(null); }
  });
  useEffect(() => watchStorefront(), []);
  useEffect(() => monitorStoreRoute(), [view]);
  const home = view === "home";
  const searchView = view!=="categories"&&(!compact||view==="search");
  const mobileHomeSearchActive = compact && home && !category && canBrowse;
  const [mobileScrolledSearch, setMobileScrolledSearch] = useState(false);
  useEffect(() => {
    if (!mobileHomeSearchActive || typeof window === "undefined") {
      setMobileScrolledSearch(false);
      return undefined;
    }
    const syncScroll = () => {
      if (document.body.hasAttribute("data-store-scroll-locked")) return;
      const y = window.scrollY || window.pageYOffset || 0;
      setMobileScrolledSearch((prev) => (prev ? y > 20 : y > 56));
    };
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => window.removeEventListener("scroll", syncScroll);
  }, [mobileHomeSearchActive]);
  const [focusSearch, setFocusSearch] = useState(false);
  const accountInitial = (() => {
    const trimmed = String(customer?.name || "").trim();
    if (!trimmed) return "";
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const first = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(trimmed)[Symbol.iterator]().next().value?.segment;
      if (first) return first.toLocaleUpperCase();
    }
    return trimmed.charAt(0).toLocaleUpperCase();
  })();
  const profileQueue = useRef(Promise.resolve());
  const profileVersion = useRef(0);
  useEffect(() => {
    if (
      !home ||
      !policy.promotions ||
      !policy.prices ||
      !policy.animations ||
      !policy.animationIntensity ||
      heroPaused ||
      reduced
    )
      return;
    const timer = setInterval(() => {
      if (!document.hidden) setSlide((value) => (value + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [
    home,
    heroPaused,
    reduced,
    policy.promotions,
    policy.prices,
    policy.animations,
    policy.animationIntensity,
  ]);
  const categoriesQuery = useQuery({
    queryKey: ["catalog", "categories"],
    queryFn: async () => {
      const data = await api("/catalog/categories");
      writePublicCache("categories", data);
      return data;
    },
    initialData: () => readPublicCache("categories"),
    initialDataUpdatedAt: 0,
    enabled: canBrowse,
  });
  const categories = categoriesQuery.data || [];
  const filteredCategories = useMemo(() => {
    const q = normalizeSearch(categorySearch);
    if (!q) return categories;
    return categories.filter((row) => {
      const parent = row.parent ? categories.find((p) => p._id === row.parent) : null;
      return [row.name, row.nameHi, parent?.name, parent?.nameHi].some((name) =>
        normalizeSearch(name).includes(q),
      );
    });
  }, [categories, categorySearch]);
  const categoryPages = Math.max(1, Math.ceil(filteredCategories.length / categoryPageSize));
  const safeCategoryPage = Math.min(categoryPage, categoryPages);
  useEffect(()=>{
    if(!categoriesQuery.isSuccess)return;
    const rows=categoriesQuery.data;
    if(category&&!rows.some(row=>row._id===category&&!row.parent)){
      setCategory("");setSub("");
    }else if(sub&&!rows.some(row=>row._id===sub&&row.parent===category)){
      setSub("");
    }
  },[categoriesQuery.data,categoriesQuery.isSuccess,category,sub]);
  const terms=searchView?debounced:"";
  const searching=!!normalizeSearch(terms);
  const canLoadProducts=canBrowse&&view!=="categories";
  const topCategories=categories.filter(row=>!row.parent);
  const categoryWise=canLoadProducts&&!category&&!searching;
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
  const emptyProducts = (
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
          }}
        >
          {t("Clear filters", "फ़िल्टर हटाएं")}
        </button>
      }
    />
  );
  const waitingForTyping = searchView && search.trim() !== debounced;
  const { products, remoteProducts, populatedSections, sectionsPending, sectionError, moreShelves, loadShelf, lastShelfEmpty } = useStoreCatalogue({
    view, filters, terms, canLoadProducts, waitingForTyping, categoryWise, categoriesQuery,
    topCategories, customerId: customer?._id, policy, compact,
  });
  const { fetchNextPage } = remoteProducts;
  const loadProducts = useCallback(() => { void fetchNextPage({ cancelRefetch: false }); }, [fetchNextPage]);
  const firstCatalogueSettled = !canBrowse || (!categoriesQuery.isPending && (!canLoadProducts || !products.isPending));
  useEffect(() => {
    if (settingsQuery.isError || (settingsQuery.isSuccess && firstCatalogueSettled)) window.smartmartStartup?.catalogueReady();
  }, [settingsQuery.isError, settingsQuery.isSuccess, firstCatalogueSettled]);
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
  useLayoutEffect(() => {
    if (session.isSuccess || session.isError) {
      useKiosk.getState().authorize(customer?._id || null, true);
    }
  }, [session.isSuccess, session.isError, customer?._id]);
  useEffect(() => {
    const updates = new Map();
    passes.forEach((pass, index) => {
      const status = statuses[index]?.data?.status;
      if (statuses[index]?.error?.status === 404) updates.set(pass.code, 'unavailable');
      else if (status && status !== pass.status) updates.set(pass.code, status);
    });
    useKiosk.getState().updatePassStatuses(updates);
  }, [passes, statuses]);
  const reset = async (signOut = false,keepGuestBills=false) => {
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
    setLocale(null);
    setSlide(0);
    useKiosk.getState().reset(keepGuestBills);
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
    const idleLimitMinutes = Number(policy.inactivityMinutes ?? settings.kioskMinutes ?? 0);
    const timer = setInterval(() => {
      if (compact && idleLimitMinutes > 0 && Date.now() - last >= idleLimitMinutes * 60000) {
        last = Date.now();
        const signedIn = !!customer || !!useKiosk.getState().accountId;
        void reset(signedIn, !signedIn);
      }
    }, 1000);
    const onVisible = () => {
      if (!document.hidden && customer) activity();
    };
    events.forEach((event) =>
      window.addEventListener(event, activity, { passive: true }),
    );
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      events.forEach((event) => window.removeEventListener(event, activity));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [customer?._id, compact, policy.inactivityMinutes, settings.kioskMinutes]);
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
  const openBag = () => {
    if (!useKiosk.getState().shoppingReady) useKiosk.getState().authorize(customer?._id || null, true);
    const currentCartCount = useKiosk.getState().cart.length;
    const shown = activePass || ticket;
    if (shown && !currentCartCount) {
      useKiosk.getState().openTicket(shown);
      setDialog("pass");
    } else setDialog("cart");
  };
  const addBag = async (selections, keepOpen = false) => {
    if (!shopping || !selections.length) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      message(t("You are offline. Reconnect to add items or create a pass.", "आप ऑफ़लाइन हैं। सामान जोड़ने के लिए इंटरनेट से जुड़ें।"), "error");
      return false;
    }
    if (!useKiosk.getState().shoppingReady) useKiosk.getState().authorize(customer?._id || null, true);
    const store = useKiosk.getState();
    const cleanSelections = selections.map((row) => ({ ...row, variant: row.variant || '', sellUnit: row.sellUnit || '' }));
    if (!store.accountId && !guestAllowed) {
      setIntent(cleanSelections);
      setSelected(null);
      setDialog("login");
      consumeReminder();
      return false;
    }
    const version = store.sessionVersion;
    const items = cleanSelections.map(({ product, variant, sellUnit, quantity }) => {
      const available = availableForUnit(product, variant, sellUnit);
      const existing =
        store.cart.find((row) => row.key === product._id + ":" + variant + ":" + sellUnit)
          ?.quantity || 0;
      return {
        product: product._id,
        variant,
        sellUnit,
        quantity: Math.min(available, existing + quantity),
      };
    });
    try {
      await send("/catalog/bag/validate", { items });
      if (useKiosk.getState().sessionVersion !== version) return false;
      for (const { product, variant, sellUnit, quantity } of cleanSelections)
        useKiosk.getState().add(product, variant, quantity, sellUnit);
      setSelected(null);
      if (!keepOpen) closeDialog();
      monitorAction('bag');
      message(t("Added to shopping bag", "बैग में जोड़ा गया"), "product-added");
      return true;
    } catch (error) {
      if (useKiosk.getState().sessionVersion !== version) return false;
      if (error.status === 401) {
        setIntent(selections);
        setSelected(null);
        setDialog("login");
      } else message(error.message, "error");
      return false;
    }
  };
  const browse = (selectedMode) => {
    setMode(selectedMode === "offers" && !showOffers ? "all" : selectedMode);
    setTimeout(() => results.current?.scrollIntoView({ block: "start" }), 30);
  };
  const open = (product, rect = null) => {
    monitorAction('product', product._id);
    if (policy.recentlyViewed)
      updateProfile("recentlyViewed", product._id, true);
    setSharedRect(rect);
    setSelected(product);
    setDialog("");
  };
  const searchValue = (value) => {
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
    monitorAction('search');
    updateHistory([term, ...pastSearches.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, 6));
  };
  const chooseCategory = (id, selectOnly = false) => {
    monitorAction('category', id);
    if (view === "categories") selectView("home");
    const group=categories.find(row=>row._id===id);
    setCategory(group?.parent||(!selectOnly && category===id&&!sub&&view!=="categories"?"":id));
    setSub(group?.parent?id:"");
    setSearch("");
    setSuggestions(false);
    browse("all");
  };
  const openPhotos = (product, index, rect = null) => {
    if (policy.recentlyViewed) updateProfile("recentlyViewed", product._id, true);
    setSharedRect(rect);
    setGallery({ product, index });
  };
  const quickAdd = (product, sellUnit = '', variant = '') => {
    const unitPolicy = effectiveUnitPolicy(product, settings);
    const activeUnits = activeSellingUnits(product, unitPolicy, variant);
    const selectedUnit = sellUnit ? activeUnits.find(u => u.key === sellUnit) : null;
    if (sellUnit && !selectedUnit) return Promise.resolve(false);
    if ((product.variants?.length && !variant && !availableForUnit(product, '', selectedUnit?.key || '')) || (!selectedUnit && !wholeUnit(product.unit))) {
      open(product);
      return Promise.resolve(false);
    }
    return addBag([{ product, variant, sellUnit: selectedUnit?.key || '', quantity: 1000 }]);
  };
  const siaBridge = useRef(null);
  useLayoutEffect(() => {
    siaBridge.current = {
      context: includeCart => ({
        ...(category ? { category: sub || category } : {}),
        ...(search.trim() ? { search: search.trim().slice(0, 100) } : {}),
        ...(includeCart && shopping && (customer || guestAllowed) && useKiosk.getState().cart.length <= 15 ? {
          cart: useKiosk.getState().cart.map(line => ({
            id: line.product._id, variant: line.variant, sellUnit: line.sellUnit || "", quantity: line.quantity,
          })),
        } : {}),
      }),
      act: action => storefrontAction(action, {
        policy, canBrowse, customer, guestAllowed, shopping, settings, themeSet, selected,
        addBag, openBag, open, selectTab, setViewer, setDialog,
        version: () => useKiosk.getState().sessionVersion,
        cart: () => useKiosk.getState().cart,
        resetLayers: () => { setDialog(""); setSelected(null); setGallery(null); setViewer(null); setAssistant(null); setFooterInfo(""); },
        support: () => setFooterInfo("support"),
        startBrowse: (selectedMode, action) => {
          if (view !== "home") selectView("home");
          setSearch(typeof action.query === "string" ? action.query.slice(0, 100) : "");
          setSuggestions(false);
          setCategory(action.category || ""); setSub(action.subcategory || "");
          setSort("featured"); setAvailability("all"); setMin(""); setMax("");
          browse(selectedMode);
        },
      }),
    };
  });
  useEffect(() => {
    if (!settingsQuery.data || session.isPending) return undefined;
    return registerSiaStorefront({
      context: includeCart => siaBridge.current.context(includeCart),
      act: action => siaBridge.current.act(action),
    });
  }, [!!settingsQuery.data, session.isPending]);
  const offers = useQuery({
    queryKey: ["catalog", "home-offers"],
    queryFn: () =>
      api("/catalog/products?mode=offers&sort=discount-desc&limit=1"),
    enabled: canBrowse && showOffers && !compact,
  });
  const card = (product, collection) => (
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
      quality={quality}
      onFavourite={(id) => updateProfile("favourites", id)}
      favourites={profile.favourites}
      onSpeak={speakProduct}
    />
  );
  const productId = selected?._id || linkedProductId;
  const detail = useQuery({
    queryKey: ["catalog", "detail", productId],
    queryFn: ({ signal }) => api("/catalog/products/" + productId, { signal }),
    enabled: canBrowse && !!productId,
  });
  useEffect(() => {
    if (!canBrowse || !linkedProductId || displayedLinkedProduct.current || detail.data?._id !== linkedProductId) return;
    displayedLinkedProduct.current = true;
    setSelected(detail.data);
  }, [canBrowse, detail.data, linkedProductId]);
  const heroPhoto = useQuery({
    queryKey: ["catalog", "hero-photo", policy.heroProduct],
    queryFn: () => api("/catalog/products/" + policy.heroProduct),
    enabled: home && canBrowse && !!policy.heroProduct,
    staleTime: 120000,
  });
  const { data: creative } = useCreativeStorefront(canBrowse && (home || view === 'categories' || policy.voiceAssistant));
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
  const speakProduct = (product, extra = {}) =>
    setAssistant({
      product,
      category: categories.find((row) => row._id === product.category),
      store: settings,
      ...extra,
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
      view,
      search: terms,
      total: products.data?.total,
      store: settings,
    });
  const activeCategory = categories.find((row) => row._id === category);
  const matchingProducts = selected ? [
    ...(products.data?.items || []),
    ...(populatedSections.find(entry => entry.cat._id === selected.category)?.data.items || []),
  ] : [];
  const collectRelated = items => [...new Map(items.filter(item =>
    item._id !== selected?._id && item.category === selected?.category,
  ).map(item => [item._id, item])).values()].slice(0, 6);
  const cachedRelated = collectRelated(matchingProducts);
  const related = useQuery({
    queryKey: ["catalog", "products", "related", customer?._id || "guest", selected?.category, policy.prices, policy.stockDisplay, policy.offers],
    queryFn: ({ signal }) => api("/catalog/products?" + parameters({ category: selected.category, limit: 7 }), { signal }),
    enabled: canBrowse && !!selected?.category && cachedRelated.length < 6,
  });
  const relatedProducts = collectRelated([...cachedRelated, ...(related.data?.items || [])]);
  const shelfSamples = populatedSections[0]?.data.items;
  const placeholderHints = useMemo(() => {
    const catalogueSamples = shelfSamples || products.data?.items || [];
    const terms = [
      ...catalogueSamples.slice(0, 3).map(product => localName(product, language).split(/\s+/).slice(0, 3).join(" ")),
      ...categories.filter(row => !row.parent).slice(0, 3).map(row => localName(row, language)),
      ...(language === "hi" ? ["तेल", "चावल"] : ["Oil", "Rice"]),
    ];
    return [...new Set(terms.filter(Boolean))];
  }, [categories, products.data?.items, shelfSamples, language]);
  const rotateSearch = !reduced && policy.animations && quality.resolved !== "disabled";
  return (
    <div
      ref={kioskRef}
      className="kiosk store-cinematic"
      data-store-3d=""
      data-app-layout={compact ? "compact" : undefined}
      data-app-view={compact ? view : undefined}
      data-app-internal={compact && (view === "categories" || (home && !!category)) ? "1" : undefined}
      data-quality={quality.resolved}
      data-motion={
        quality.resolved !== "disabled"
          ? "on"
          : "off"
      }
    >
      <header
        className="kiosk-header retail-header"
        data-scrolled-search={mobileHomeSearchActive && mobileScrolledSearch ? "1" : undefined}
      >
        <div className="shell header-inner">
          {mobileHomeSearchActive && mobileScrolledSearch && (
            <StoreSearchLaunch
              className="store-search-launch--sticky"
              hints={placeholderHints}
              locale={language}
              rotate={rotateSearch}
              onClick={() => selectTab("search")}
            />
          )}
          <Link
            to="/"
            className="brand-link"
            onClick={() => {
              setSearch("");
              setDebounced("");
              setCategory("");
              setSub("");
              setMode("all");
              setMin("");
              setMax("");
              window.scrollTo(0, 0);
            }}
            aria-label={settings.name}
          >
            <Brand name={settings.name} logo={settings.logo} />
          </Link>
          <div className="search-wrap" hidden={!searchView}>
            {compact && view === "search" && (
              <button type="button" className="mobile-back-btn" aria-label={t("Back", "वापस")} onClick={() => selectView("home")}>
                <AppBackIcon size={20}/>
              </button>
            )}
            <form
              className="search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                rememberSearch(search);
                setSuggestions(false);
                if (compact) searchInput.current?.blur();
                const qNorm = normalizeSearch(search.trim());
                const exactCategory = suggestedGroups.find((g) => normalizeSearch(g.name) === qNorm || normalizeSearch(g.nameHi || '') === qNorm)
                  || (suggestedGroups.length === 1 && !products.data?.items?.length ? suggestedGroups[0] : null);
                if (exactCategory) {
                  monitorAction('search-category', exactCategory._id);
                  chooseCategory(exactCategory._id, true);
                  return;
                }
                const exactProduct = products.data?.items?.find(item => [item.name, item.nameHi].some(name => name && normalizeSearch(name) === qNorm));
                if (exactProduct) monitorAction('search-product', exactProduct._id);
                browse("all");
              }}
            >
              <Search size={20} />
              <StoreSearchInput
                ref={searchInput} hints={placeholderHints} locale={language} rotate={rotateSearch && searchView && !search}
                inputMode="search"
                enterKeyHint="search"
                maxLength={100}
                aria-label={t("Search products", "उत्पाद खोजें")}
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
            {canBrowse && suggestions && search.trim() && (waitingForTyping || remoteProducts.isPending) &&
              <div className="suggestions store-search-pending"><StoreSkeleton type="profile" count={2} label={t("Searching…", "खोज रहे हैं…")}/></div>}
            {canBrowse &&
              suggestions &&
              debounced &&
              !waitingForTyping && (products.data?.items.length||suggestedGroups.length)>0 && (
                <div className="suggestions">
                  {suggestedGroups.map(group=><button key={group._id} type="button"
                    onMouseDown={e=>e.preventDefault()}
                    onClick={()=>chooseCategory(group._id, true)}><Search size={16}/><span>{localName(group,language)} <small>{t("Category","श्रेणी")}</small></span><ArrowDownRight size={14}/></button>)}
                  {(products.data?.items.slice(0,5)||[]).map((product) => (
                      <button key={product._id} type="button" onMouseDown={e=>e.preventDefault()} onClick={() => { rememberSearch(search); setSuggestions(false); open(product); }}>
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
            <DownloadAppButton locale={language} onClick={() => setDialog("downloadApp")} />
            {!compact && (
              <StoreHeaderMore label={t("More store controls", "दुकान के अन्य विकल्प")}>
                <button type="button" className="icon-button header-icon" aria-label={t("Voice assistance", "आवाज़ सहायक")}
                  title={t("Voice assistance", "आवाज़ सहायक")} disabled={!policy.voiceAssistant || !canBrowse} onClick={speakPage}>
                  <Headset size={19} aria-hidden="true"/>
                  <span>{t("Voice assistance", "आवाज़ सहायक")}</span>
                </button>
                <BackgroundMusicButton language={language} showLabel/>
                <ShoppingSoundsButton defaults={settings.notificationDefaults} language={language} />
                <button type="button" className="icon-button header-icon" aria-label={t("Switch to Hindi", "Switch to English")}
                  title={t("Switch to Hindi", "Switch to English")} onClick={() => setLocale(language === "hi" ? "en" : "hi")}>
                  <Languages size={19} aria-hidden="true"/>
                  <span>{t("Switch to Hindi", "Switch to English")}</span>
                </button>
              </StoreHeaderMore>
            )}
            <button type="button" className="icon-button header-icon header-bills" aria-label={t("My Bills", "मेरे बिल")}
              title={t("My Bills", "मेरे बिल")} onClick={() => setDialog("bills")}>
              <AppBillsIcon size={19}/>
            </button>
            <button
              className="icon-button header-icon header-theme"
              aria-label={t("Change theme", "थीम बदलें")}
              title={t("Toggle dark mode", "डार्क/लाइट मोड बदलें")}
              onClick={toggleTheme}
            >
              <AnimatedSun key={themeRevision} enabled={quality.gsap} />
              <Moon size={19} className="moon-icon" />
            </button>
            {compact && (
              <StoreHeaderMore label={t("More store controls", "दुकान के अन्य विकल्प")}>
                {policy.favourites && canBrowse && (
                  <button type="button" className="icon-button header-icon favourite-heart-btn" aria-pressed={profile.favourites.length > 0} aria-label={t("Favourites", "पसंदीदा")}
                    title={t("Favourites", "पसंदीदा")} onClick={() => setDialog("favourites")}>
                    <Heart size={19} fill={profile.favourites.length > 0 ? "currentColor" : "none"} aria-hidden="true"/>
                    <span>{t("Favourites", "पसंदीदा")}</span>
                  </button>
                )}
                <button type="button" className="icon-button header-icon" aria-label={t("Voice assistance", "आवाज़ सहायक")}
                  title={t("Voice assistance", "आवाज़ सहायक")} disabled={!policy.voiceAssistant || !canBrowse} onClick={speakPage}>
                  <Headset size={19} aria-hidden="true"/>
                  <span>{t("Voice assistance", "आवाज़ सहायक")}</span>
                </button>
                <BackgroundMusicButton language={language} showLabel/>
                <ShoppingSoundsButton defaults={settings.notificationDefaults} language={language} />
                <button type="button" className="icon-button header-icon" aria-label={t("Switch to Hindi", "Switch to English")}
                  title={t("Switch to Hindi", "Switch to English")} onClick={() => setLocale(language === "hi" ? "en" : "hi")}>
                  <Languages size={19} aria-hidden="true"/>
                  <span>{t("Switch to Hindi", "Switch to English")}</span>
                </button>
              </StoreHeaderMore>
            )}
            {policy.favourites && canBrowse && (
              <button
                className="icon-button header-icon header-favourites favourite-heart-btn"
                aria-pressed={profile.favourites.length > 0}
                aria-label={t("Favourites", "पसंदीदा")}
                title={t("Favourites", "पसंदीदा")}
                onClick={() => setDialog("favourites")}
              >
                <Heart size={19} fill={profile.favourites.length > 0 ? "currentColor" : "none"} aria-hidden="true" />
              </button>
            )}
            {customer ? (
              <button
                className="top-button account-button"
                aria-label={customer.name.split(" ")[0]}
                title={customer.name}
                onClick={() => setDialog("profile")}
              >
                {accountInitial ? <b className="account-initial" aria-hidden="true">{accountInitial}</b> : <UserRound size={19} aria-hidden="true"/>}
              </button>
            ) : (
              <Link
                className="top-button account-button"
                to="/login"
                state={{ language }}
                aria-label={t("Sign in", "साइन इन")}
              >
                <UserRound size={19} aria-hidden="true"/>
                <span className="sr-only">{t("Sign in", "साइन इन")}</span>
              </Link>
            )}
            {shopping && canBrowse && (
              <button
                className="bag-button"
                onClick={openBag}
                aria-label={t("Shopping bag", "खरीदारी बैग") + " " + cartCount}
              >
                <ShoppingBag size={19} aria-hidden="true"/>
                <span className="retail-cart-quantity" data-filled={cartCount > 0 || undefined}>{cartCount > 99 ? "99+" : cartCount}</span>
              </button>
            )}
          </nav>
        </div>
      </header>
      <StoreConnection locale={language} onRefresh={() => queryClient.invalidateQueries({ queryKey: ["catalog"] })}/>
      {canBrowse ? (
        <PullToRefresh enabled={compact && !dialog && !selected && !gallery && !viewer} locale={language} onRefresh={() => queryClient.invalidateQueries({ queryKey: ["catalog"] })}>
        <main
          className="shell store-main space-y-8 pt-4 sm:space-y-10 sm:pt-6"
          onTouchStart={(event) => {
            if (!compact || view === "home" || event.touches.length !== 1) return;
            const touch = event.touches[0];
            if (touch.clientX < 28 || touch.clientX > 110) return;
            if (event.target?.closest?.('.carousel-media, .showroom-grid, input, textarea, [data-zoomed="true"]')) return;
            swipeNav.current = { x: touch.clientX, y: touch.clientY };
          }}
          onTouchEnd={(event) => {
            const start = swipeNav.current;
            swipeNav.current = null;
            if (!start || !event.changedTouches?.length) return;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            if (dx > 72 && dx > Math.abs(dy) * 1.45) selectView("home");
          }}
          onTouchCancel={() => { swipeNav.current = null; }}
        >
        <motion.div
          key={compact ? view : "store"}
          className="min-w-0 space-y-8 sm:space-y-10"
          variants={tabMotionVariants(
            view === "home" ? -1 : 1,
            compact ? motionProfile.level : (motionProfile.level === "reduced" ? "reduced" : "lite"),
          )}
          initial="initial"
          animate="animate"
        >
          {compact && view === "categories" && (
            <div className="mobile-inline-nav-header">
              <MobileScreenHeader
                title={t("Categories", "श्रेणियाँ")}
                subtitle={categories.length ? `${categories.length} ${t("collections", "संग्रह")}` : ""}
                backLabel={t("Back", "वापस")}
                onBack={() => selectView("home")}
                actions={
                  <button type="button" className="icon-button" aria-label={t("Search products", "उत्पाद खोजें")} onClick={() => selectTab("search")}>
                    <AppSearchIcon size={18}/>
                  </button>
                }
              />
            </div>
          )}
          {compact && home && !!category && activeCategory && (
            <div className="mobile-inline-nav-header">
              <MobileScreenHeader
                title={localName((sub ? categories.find((row) => row._id === sub) : activeCategory) || activeCategory, language)}
                subtitle={products.data ? `${products.data.total} ${t(products.data.total === 1 ? "product" : "products", "उत्पाद")}` : ""}
                backLabel={t("Back", "वापस")}
                onBack={() => {
                  if (sub) setSub("");
                  else { setCategory(""); setSub(""); browse("all"); }
                }}
                actions={<>
                  <button type="button" className="icon-button" aria-label={t("Search products", "उत्पाद खोजें")} onClick={() => selectTab("search")}>
                    <AppSearchIcon size={18}/>
                  </button>
                  <button type="button" className="icon-button" aria-label={t("Filters", "फ़िल्टर")} onClick={() => setDialog("filters")}>
                    <AppFilterIcon size={18}/>
                  </button>
                </>}
              />
            </div>
          )}
          {compact && home && !category && <StoreSearchLaunch hints={placeholderHints} locale={language} rotate={rotateSearch}
            onClick={() => selectTab("search")}/>}
          {home && (!compact || !category) && <ShowroomHero
            {...{ policy, language, slide, reduced, browse, quality }}
            setPaused={setHeroPaused}
            onSelectSlide={setSlide}
            storeName={settings.name}
            photo={heroPhoto.data}
            artwork={activeArtwork(creative?.hero)}
            onOpen={open}
          />}
          {((home && (!compact || !category)) || view === "categories") && <section
            id="categories"
            className="gsap-reveal min-w-0 scroll-mt-36"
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
              {view==="categories"?<button className="text-button section-link" onClick={()=>{setCategorySearch("");setCategoryPage(1);selectView("home");window.scrollTo(0,0);}}>
                <ArrowLeft size={17}/> {t("Back to shopping","खरीदारी पर लौटें")}
              </button>:<button
                className="text-button section-link"
                onClick={() => {setCategorySearch("");setCategoryPage(1);selectView("categories");}}
              >
                {t("View all categories", "सभी श्रेणियाँ देखें")} <ArrowRight size={17} />
              </button>}
            </div>
            {view === "categories" && categories.length > 0 && (
              <div className="mb-3 max-w-md">
                <div className="search small-search">
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label={t("Search categories", "श्रेणियाँ खोजें")}
                    placeholder={t("Search all categories…", "सभी श्रेणियाँ खोजें…")}
                    value={categorySearch}
                    onChange={(event) => {
                      setCategorySearch(event.target.value);
                      setCategoryPage(1);
                    }}
                  />
                  {categorySearch && (
                    <button
                      type="button"
                      aria-label={t("Clear category search", "श्रेणी खोज साफ़ करें")}
                      onClick={() => {
                        setCategorySearch("");
                        setCategoryPage(1);
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
            )}
            {categoriesQuery.isPending ? (
              <StoreSkeleton type="categories" count={6} label={t("Loading categories…", "श्रेणियाँ लोड हो रही हैं…")} />
            ) : categoriesQuery.isError ? (
              <Failure query={categoriesQuery} />
            ) : categories.length ? (
              view === "categories" && filteredCategories.length === 0 ? (
                <Empty
                  title={t("No matching categories", "कोई श्रेणी नहीं मिली")}
                  description={t("Try another keyword or clear your search.", "दूसरा शब्द आज़माएं या खोज हटाएं।")}
                  action={
                    <button type="button" className="secondary" onClick={() => { setCategorySearch(""); setCategoryPage(1); }}>
                      {t("Show all categories", "सभी श्रेणियाँ दिखाएं")}
                    </button>
                  }
                />
              ) : (
                <>
                  <div className={"category-grid retail-category-grid" + (view === "categories" ? " category-grid-all" : "")}>
                    {(view==="categories"
                      ? filteredCategories.slice((safeCategoryPage - 1) * categoryPageSize, safeCategoryPage * categoryPageSize)
                      : categories.filter(row=>!row.parent).slice(0,8))
                      .map((row) => (
                        <motion.button
                          tabIndex={0}
                          initial={
                            quality.resolved !== "disabled" && !reduced
                              ? { opacity: 0.92, y: 6 }
                              : false
                          }
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          whileHover={quality.resolved !== "disabled" && !quality.tilt3d ? { y: -3 } : undefined}
                          whileTap={quality.resolved !== "disabled" && !quality.tilt3d ? { scale: 0.98 } : undefined}
                          key={row._id}
                          className={
                            "category-card retail-category-card group flex min-w-0 flex-col items-stretch color-" +
                            row.icon +
                            ((row.parent?sub:category) === row._id ? " active" : "")
                          }
                          aria-pressed={(row.parent?sub:category) === row._id}
                          onClick={() => chooseCategory(row._id)}
                        >
                          <CategoryArtwork row={row} categories={categories} artwork={activeArtwork(creative?.categories?.[row._id])}/>
                          <span className="retail-category-caption flex min-w-0 items-start justify-between gap-1.5">
                            <span className="min-w-0">
                              <strong className="line-clamp-2">{localName(row, language)}</strong>
                              {row.parent&&<small className="line-clamp-1">{localName(categories.find(parent=>parent._id===row.parent),language)}</small>}
                            </span>
                            <ArrowDownRight size={14} aria-hidden="true" className="retail-category-arrow shrink-0"/>
                          </span>
                        </motion.button>
                      ))}
                  </div>
                  {view === "categories" && (
                    <Pager
                      page={safeCategoryPage}
                      pages={categoryPages}
                      onPage={(next) => {
                        setCategoryPage(next);
                        window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
                      }}
                    />
                  )}
                </>
              )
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
                    !reduced && quality.resolved !== "disabled" ? { opacity: 0, y: 6 } : false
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
              <button
                className="secondary filter-button"
                onClick={() => setDialog("filters")}
              >
                <SlidersHorizontal size={17} />
                {t("Filters", "फ़िल्टर")}
                {(min || max || sort !== "featured" || availability !== "all") && <i />}
              </button>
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
                      data-mode={key}
                      data-flash={key === "new" && newArrivalFlash ? "on" : undefined}
                      className={mode === key ? "active" : ""}
                      key={key}
                      onAnimationEnd={() => {
                        if (key === "new" && newArrivalFlash) {
                          newArrivalFlashPlayed = true;
                          setNewArrivalFlash(false);
                        }
                      }}
                      onClick={() => {
                        setMode(key);
                        if (key !== "offers" && sort === "discount-desc")
                          setSort("featured");
                      }}
                    >
                      {key === "offers" && <Sparkles size={15} />} {t(en, hi)}
                    </button>
                  ))}
              </div>
            </div>
            {mode === "offers" && showOffers && (
              <div className="mb-4 max-w-60">
                <Field label={t("Offer category", "ऑफ़र श्रेणी")}>
                  <Select
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value);
                      setSub("");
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
                  </Select>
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
                      }}
                    >
                      {localName(row, language)}
                    </button>
                  ))}
              </div>
            )}
            {searching&&products.data?.suggestion&&<p className="text-sm text-muted">{t("Did you mean","क्या आपका मतलब है")} <button type="button" className="text-button" onClick={()=>searchValue(products.data.suggestion)}>{products.data.suggestion}</button>?</p>}
            {categoryWise ? (
              categoriesQuery.isError ? <Failure query={categoriesQuery} /> : <>
                {populatedSections.length > 0 ? (
                  <div className="category-sections">
                    {populatedSections.map(({ cat, data }) => {
                      const categoryName = localName(cat, language);
                      const hasMore = data.total > data.items.length;
                      const moreLabel = t(`See more in ${categoryName}`, `${categoryName} में और देखें`);
                      return (
                        <div key={cat._id} className="category-products-group">
                          <div className="category-group-head">
                            <h3>{categoryName}</h3>
                            {hasMore && (
                              <button type="button" className="text-button category-group-link" aria-label={moreLabel}
                                onClick={() => chooseCategory(cat._id)}>
                                {t("See more", "और देखें")} <ArrowRight size={15} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          <div className="product-grid showroom-grid" role="region" aria-label={categoryName} tabIndex={0}
                            data-columns={policy.columns} data-size={policy.cardSize}>
                            {data.items.map(product => card(product, "catalogue-" + cat._id))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : sectionsPending ? (
                  <StoreSkeleton label={t("Loading the catalogue…", "कैटलॉग लोड हो रहा है…")} />
                ) : !moreShelves && !sectionError ? emptyProducts : null}
                {sectionError ? <Failure query={sectionError} /> : (moreShelves || (sectionsPending && populatedSections.length > 0)) && (
                  <CatalogueLoadMore language={language} categories onLoad={loadShelf} busy={sectionsPending} advancePastEmpty={lastShelfEmpty}
                    motionEnabled={quality.resolved !== 'disabled' && quality.resolved !== 'low'} />
                )}
              </>
            ) : products.isPending ? (
              <StoreSkeleton label={searching ? t("Loading search results…", "खोज परिणाम लोड हो रहे हैं…") : t("Loading products…", "उत्पाद लोड हो रहे हैं…")} />
            ) : !products.data && products.isError ? (
              <Failure query={products} />
            ) : products.data?.items.length ? (
              <>
                <div className="product-grid showroom-grid showroom-grid-paginated" data-columns={policy.columns} data-size={policy.cardSize}>
                  {products.data.items.map(product => card(product, "catalogue"))}
                </div>
                {remoteProducts.hasNextPage && (
                  <CatalogueLoadMore language={language} onLoad={loadProducts} busy={remoteProducts.isFetching}
                    failed={remoteProducts.isFetchNextPageError} motionEnabled={quality.resolved !== 'disabled' && quality.resolved !== 'low'} />
                )}
              </>
            ) : emptyProducts}
          </section>}
          {compact && home && policy.recentlyViewed && !!profile.recentlyViewed.length && <button type="button" className="store-recent-link" onClick={() => setDialog("recentlyViewed")}>
            <History size={18}/>{t("Recently viewed", "हाल ही में देखे गए")} <ArrowRight size={16}/>
          </button>}
        </motion.div>
        </main>
        </PullToRefresh>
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
          {!isCapacitorApp() && (
            <Link className="text-button" to="/admin/login">
              {t("Staff portal", "स्टाफ़ पोर्टल")}
            </Link>
          )}
        </nav>
      )}
      <StoreFooter
        compact={compact}
        info={footerInfo}
        onInfo={setFooterInfo}
        quality={quality}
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
        accountInitial={accountInitial}
        accountName={customer?.name || ""}
        onSelect={selectTab}
      />}
      {gallery && canBrowse && <Suspense fallback={<Dialog title={localName(gallery.product, language)} fixedHeader className="store-gallery" onClose={() => setGallery(null)}>
        <StoreSkeleton type="detail" count={1} label={t("Loading product gallery…", "उत्पाद गैलरी लोड हो रही है…")} />
      </Dialog>}>
        <ProductGallery key={gallery.product._id} product={gallery.product} index={gallery.index} sharedRect={sharedRect} {...{ categories, policy }}
          locale={language} onClose={() => setGallery(null)}
          onSpeak={policy.voiceAssistant && policy.productNarration ? speakProduct : undefined}
          onDetails={(product) => { setGallery(null); open(product, sharedRect); }} onView={setViewer}/>
      </Suspense>}
      {selected && canBrowse && (
        <Suspense fallback={<Dialog title={localName(selected, language)} fixedHeader wide className="detail-dialog retail-detail-dialog" onClose={dismissProduct}>
          <StoreSkeleton type="detail" count={1} label={t("Opening product…", "उत्पाद खुल रहा है…")}/>
        </Dialog>}>
          <ProductDetail
            key={selected._id}
            product={detail.data || selected}
            sharedRect={sharedRect}
            {...{ categories, settings, profile }}
            locale={language}
            shopping={shopping}
            compact={compact}
            onAdd={(product, variant, quantity, sellUnit = "") =>
              addBag([{ product, variant, sellUnit, quantity }])
            }
            onOpenBag={() => {
              setSelected(null);
              openBag();
            }}
            relatedProducts={relatedProducts}
            onOpen={open}
            quality={quality}
            toggle={updateProfile}
            addToList={addToList}
            onView={setViewer}
            onSpeak={speakProduct}
            onClose={dismissProduct}
          />
        </Suspense>
      )}
      {shopping && canBrowse && dialog === "cart" && (
        <Suspense fallback={null}>
          <Cart
            {...{ settings, customer }}
            activePass={activePass}
            motionEnabled={quality.resolved !== "disabled"}
            locale={language}
            onIssued={() => setDialog("pass")}
            onClose={closeDialog}
          />
        </Suspense>
      )}
      {dialog === "pass" && ticket && (
        <Suspense fallback={null}>
          <ShoppingPass
            {...{ ticket, settings }}
            status={ticketStatus}
            detailsError={ticketQuery?.isError}
            onRetryDetails={() => ticketQuery?.refetch()}
            locale={language}
            onDone={closeDialog}
            onClose={closeDialog}
            onBills={()=>setDialog("bills")}
            onAddMore={() => {
              closeDialog();
              message(
                t(
                  `Add more items to your bag, then tap "Add to active pass · ${ticket.code}".`,
                  `बैग में और सामान जोड़ें, फिर "सक्रिय पास में जोड़ें · ${ticket.code}" दबाएं।`,
                ),
              );
            }}
            onVoice={
              policy.voiceAssistant
                ? () => setAssistant({ ticket: true })
                : undefined
            }
          />
        </Suspense>
      )}
      {dialog === "login" && (
        <Suspense fallback={null}>
          <ShoppingLogin
            settings={settings}
            initialView={intent ? "login" : "welcome"}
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
        <Suspense fallback={null}>
          <CustomerAccount
            settings={settings}
            customer={customer}
            onClose={() => setDialog("")}
            onLogout={() => reset(true)}
            onBills={()=>setDialog("bills")}
          />
        </Suspense>
      )}
      {dialog === "bills" && (
        <Suspense fallback={null}>
          <MyBills customer={customer} tickets={passes} statuses={statuses.map(query=>query.data)} settings={settings}
            onClose={closeDialog} onTicket={pass=>{useKiosk.getState().openTicket(pass);setDialog("pass");}}/>
        </Suspense>
      )}
      {dialog === "app-account" && (
        <Dialog fixedHeader title={t("Account", "खाता")} onClose={closeDialog}>
          <div className="store-account-actions">
            {customer
              ? <button type="button" className="primary" onClick={() => setDialog("profile")}><UserRound size={18}/>{customer.name}</button>
              : <Link className="primary" to="/login" state={{ language }}><UserRound size={18}/>{t("Sign in", "साइन इन")}</Link>}
            <button type="button" className="secondary" onClick={()=>setDialog("bills")}><Receipt size={17}/>My Bills</button>
            {policy.favourites && canBrowse && <button type="button" className="secondary favourite-heart-btn" aria-pressed={profile.favourites.length > 0} onClick={() => setDialog("favourites")}>
              <Heart size={17} fill={profile.favourites.length > 0 ? "currentColor" : "none"} aria-hidden="true"/>{t("Favourites", "पसंदीदा")}</button>}
            {policy.recentlyViewed && canBrowse && <button type="button" className="secondary" onClick={() => setDialog("recentlyViewed")}>
              <History size={17}/>{t("Recently viewed", "हाल ही में देखे गए")}</button>}
            {shopping && canBrowse && <button type="button" className="secondary" onClick={() => setDialog("shoppingList")}>
              <ShoppingBag size={17}/>{t("Shopping list", "खरीदारी सूची")}</button>}
            <button type="button" className="secondary" onClick={() => { toggleTheme(); closeDialog(); }}><Sun size={17}/>{t("Change theme", "थीम बदलें")}</button>
            <button type="button" className="secondary" onClick={() => { setLocale(language === "hi" ? "en" : "hi"); closeDialog(); }}>
              <Languages size={17}/>{t("Switch to Hindi", "Switch to English")}</button>
            <Field label={t("Animation quality", "एनीमेशन गुणवत्ता")}>
              <Select aria-label={t("Animation quality", "एनीमेशन गुणवत्ता")} value={quality.preference} onChange={event => quality.setPreference(event.target.value)}>
                <option value="ultra">{t("Ultra", "अल्ट्रा")}</option>
                <option value="high">{t("High", "उच्च")}</option>
                <option value="balanced">{t("Balanced", "संतुलित")}</option>
                <option value="low">{t("Low", "कम")}</option>
                <option value="disabled">{t("Disabled", "बंद")}</option>
              </Select>
            </Field>
            {policy.fullscreen && document.fullscreenEnabled && <button type="button" className="secondary" onClick={() => {
              closeDialog();
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen().catch(error => message(error.message, "error"));
            }}>{t("Fullscreen", "पूर्ण स्क्रीन")}</button>}
            {appDownloadLabel && (
              <button type="button" className="secondary" onClick={() => setDialog("downloadApp")}>
                <SmartphoneDownloadIcon size={17}/>{appDownloadLabel}
              </button>
            )}
          </div>
        </Dialog>
      )}
      <AppDownloadDialog open={dialog === "downloadApp"} onClose={closeDialog} settings={settings} locale={language} />
      {dialog === "filters" && (
        <Dialog
          title={t("Filters and sorting", "फ़िल्टर और क्रम")}
          fixedHeader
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
              setSort(values.get("sort") || "featured");
              setAvailability(values.get("availability") || "all");
              setDialog("");
              results.current?.scrollIntoView();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Sort products", "उत्पाद क्रमबद्ध करें")}>
                <Select name="sort" defaultValue={sort}>
                  <option value="featured">{t("Recommended", "सुझाए गए")}</option>
                  <option value="new">{t("Newest", "सबसे नए")}</option>
                  <option value="trending">{t("Most popular", "सबसे लोकप्रिय")}</option>
                  <option value="name">{t("Name", "नाम")}</option>
                  {policy.prices && <><option value="price-asc">{t("Price: low to high", "कम से अधिक कीमत")}</option>
                    <option value="price-desc">{t("Price: high to low", "अधिक से कम कीमत")}</option></>}
                  {mode === "offers" && <option value="discount-desc">{t("Highest discount", "सबसे अधिक छूट")}</option>}
                </Select>
              </Field>
              <Field label={t("Availability", "उपलब्धता")}>
                <Select name="availability" defaultValue={policy.stockDisplay === "hide" && availability === "out" ? "all" : availability}>
                  <option value="all">{t("All products", "सभी उत्पाद")}</option>
                  <option value="in">{t("In stock", "स्टॉक में")}</option>
                  {policy.stockDisplay !== "hide" && <option value="out">{t("Out of stock", "स्टॉक में नहीं")}</option>}
                </Select>
              </Field>
            </div>
            {policy.prices && <div className="grid gap-3 sm:grid-cols-2">
              <Field
                placeholder={t("Min amount", "न्यूनतम राशि")}
                label={t("Minimum", "न्यूनतम")}
                name="min"
                type="number"
                min="0"
                step=".01"
                defaultValue={min}
              />
              <Field
                placeholder={t("Max amount", "अधिकतम राशि")}
                label={t("Maximum", "अधिकतम")}
                name="max"
                type="number"
                min="0"
                step=".01"
                defaultValue={max}
              />
            </div>}
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary w-full justify-center sm:w-auto"
                onClick={() => {
                  setMin("");
                  setMax("");
                  setSort("featured");
                  setAvailability("all");
                  setDialog("");
                }}
              >
                {t("Reset", "रीसेट")}
              </button>
              <button className="primary w-full justify-center sm:w-auto">
                {t("Apply filters", "फ़िल्टर लगाएं")}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {canBrowse && visibleSaved && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
      {canBrowse && policy.viewer3D && viewer && (
        <Suspense fallback={<Dialog title={localName(viewer, language)} wide onClose={() => setViewer(null)}>
          <StoreSkeleton type="viewer" count={1} label={t("Loading product view…", "उत्पाद दृश्य लोड हो रहा है…")}/>
        </Dialog>}>
          <ProductViewer
            key={viewer._id}
            product={viewer}
            {...{ categories }}
            experience={settings.experience}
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
      {canBrowse && (
        <StepGuide
          locale={language}
          triggerKey={phone && home && !cartCount && !category && !search ? '' : `${cartCount}|${category}|${search ? 's' : ''}|${view}`}
          hidden={!!(selected || gallery || viewer || dialog || assistant || footerInfo)}
          activeId={
            cartCount > 0
              ? "bag"
              : search || category || !home
                ? "add"
                : "browse"
          }
          steps={[
            {
              id: "browse",
              target: ".kiosk-header .search input, .store-search-launch, #categories .category-card",
              title: t("Search or choose category", "खोजें या श्रेणी चुनें"),
              description: t(
                "Type any product name here or pick a category below.",
                "यहाँ प्रोडक्ट का नाम लिखें या नीचे श्रेणी चुनें।",
              ),
            },
            {
              id: "add",
              target: "#products .retail-bag-action:not(:disabled), #products .showroom-card",
              title: t("Tap + Add to pick item", "+ जोड़ें दबाएं"),
              description: t(
                "Click + Add on any product card, or tap its title for details.",
                "बैग में जोड़ने के लिए + जोड़ें दबाएं या विवरण के लिए नाम पर टैप करें।",
              ),
            },
            {
              id: "bag",
              target: ".bag-button, .store-app-nav [data-nav=\"cart\"]",
              title: t(
                cartCount > 0 ? `Open bag (${cartCount} ready)` : "Open Shopping Bag",
                cartCount > 0 ? `बैग खोलें (${cartCount} आइटम)` : "खरीदारी बैग खोलें",
              ),
              description: t(
                "Tap here to review savings and generate your counter QR.",
                "बचत देखने और काउंटर QR पास बनाने के लिए यहाँ टैप करें।",
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
