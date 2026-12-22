/** هوية المنصة الافتراضية والهوية العامة المنشورة. */
module.exports = function createBranding({ getDb, safeImage }) {
  const defaultBranding = {
    adminBrandTag: "SUPER ADMIN / FULL ACCESS",
    shopBrandTag: "ORDER CONTROL / STORE",
    customerBrandTag: "ORDER / LIVE",
    screenBrandTag: "ORDER SCREEN",
    workspaceLabel: "WORKSPACE",
    adminFooter: "سوبر أدمن · كامل الصلاحيات",
    shopFooter: "إدارة الطلبات اليومية",
    workLabel: "لوحة العمل",
    loginBrandTag: "STEP · ORDER MANAGEMENT",
    loginHeadline: "طلباتك، بإيقاع أفضل. من أول مسح.",
    loginIntro: "مساحة هادئة لإدارة متجرك ومتابعة كل طلب حتى لحظة الاستلام.",
    customerBannerTitle: "تجربة هادئة، حتى أول رشفة.",
    customerBannerCopy: "تابع حالة طلبك مباشرة من هنا.",
    screenInstructions: "امسح رمز طلبك لمتابعة حالته",
    brandMark: "S",
    appIcon: "",
    appLogoLight: "",
    appLogoDark: "",
    bannerImage: "",
  };

  const publicBranding = () => {
    const branding = { ...defaultBranding, ...(getDb().settings.branding || {}) };
    branding.bannerImage = safeImage(branding.bannerImage);
    branding.appIcon = safeImage(branding.appIcon);
    branding.appLogoLight = safeImage(branding.appLogoLight);
    branding.appLogoDark = safeImage(branding.appLogoDark);
    return branding;
  };
  return { defaultBranding, publicBranding };
};
