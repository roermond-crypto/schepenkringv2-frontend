export const routes = {
  home: "/nl",
  buy: "/nl/aankopen",
  sell: "/nl/verkopen",
  yachts: "/nl/yachts",
  harbors: "/nl/harbors",
  contact: "/nl/contact",
  faq: "/nl/faq",
  login: "/nl/auth",
  dashboard: "/nl/dashboard",
};

export const liveSite = "https://www.nauticsecure.nl";

export const navigation = [
  { label: "Boot kopen", href: routes.buy },
  { label: "Boot verkopen", href: routes.sell },
  { label: "Jachten", href: routes.yachts },
  { label: "Jachthavens", href: routes.harbors },
  { label: "FAQ", href: routes.faq },
];

export const questions = [
  {
    question: "Kan ik mijn boot zelf verkopen?",
    answer: "Ja. Je houdt zelf de regie over de verkoop. NauticSecure helpt je bij de presentatie, de afspraken, de betaling en de overdracht.",
  },
  {
    question: "Hoe wordt de betaling geregeld?",
    answer: "De betaling loopt via een onafhankelijke derdenrekening. NauticSecure begeleidt de afhandeling tussen koper en verkoper.",
  },
  {
    question: "Kan ik begeleiding krijgen als koper?",
    answer: "Ja. NauticSecure biedt kopers begeleiding door NBMS-makelaars, onder andere bij de koopovereenkomst, betaling en overdracht.",
  },
] as const;
