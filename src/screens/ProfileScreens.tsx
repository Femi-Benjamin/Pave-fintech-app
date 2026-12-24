import { InstallAppButton } from "../pwa/InstallExperience";
import { PinSettings } from "../components/PinSettings";
import { HelpCenterView, LegalDocumentView } from "../components/LegalViews";
import { LEGAL_DOCUMENTS } from "../content/legal";
import type { LegalSlug } from "../content/legal";
import React, { useRef, useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  User,
  Shield,
  Landmark,
  Bell,
  Lock,
  HelpCircle,
  BookOpen,
  ChevronRight,
  X,
  CheckCircle2,
  FileText,
  Mail,
  ShieldCheck,
  LogOut,
  Loader,
  Settings,
  AlertTriangle,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";
import { Avatar, Badge, Input, PaveBtn, ScreenHeader } from "../components/UI";
import { extractImageUrl, isHttpUrl } from "../utils/avatar";
import { Screen } from "../pave-data";
import { useLocalStore } from "../hooks/useLocalStore";
import { useThemePreference } from "../lib/theme";
import type { ThemePreference } from "../lib/theme";
import { ProfileScreenSkeleton } from "../components/Skeleton";
import { getApiErrorMessage, extractUserIdFromToken } from "../api/auth";
import { getToken, setToken, isTokenValid } from "../lib/authStorage";
import {
  useDeleteUserAccountMutation,
  useProfileQuery,
  useSavingsQuery,
  useUpdateProfileMutation,
  useUserAccountDetailsQuery,
  useUploadUserImageMutation,
  useVerifyMfaTokenMutation,
  useVerifySecurityAnswerMutation,
} from "../hooks/usePaveApi";
import type { UpdateProfilePayload } from "../api/auth";

type ProfilePanel =
  "personal" | "kyc" | "bank" | "notifications" | "security" | "help" | "terms";

type RowTint = { bg: string; fg: string };

/**
 * One settings card: icon tile, title (+ optional status badge), a one-line
 * description, an optional trailing visual + action label, and a chevron.
 * The whole card is a single button so it is one keyboard/tap target.
 */
const THEME_ORDER: ThemePreference[] = ["system", "light", "dark"];
const THEME_LABELS: Record<ThemePreference, string> = {
  system: "Match device",
  light: "Light",
  dark: "Dark",
};

function ProfileRow({
  icon,
  tint,
  title,
  subtitle,
  badge,
  trailing,
  action,
  compact = false,
  onClick,
}: {
  icon: React.ReactNode;
  tint: RowTint;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  trailing?: React.ReactNode;
  action?: string;
  compact?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group pave-card pave-card-interactive !rounded-2xl flex w-full items-center text-left cursor-pointer ${
        compact ? "gap-3 p-3.5" : "gap-4 p-4"
      }`}
    >
      <span
        className={`row-chip flex shrink-0 items-center justify-center rounded-xl ring-1 ring-black/5 ${
          compact ? "h-10 w-10" : "h-11 w-11"
        }`}
        style={{ background: tint.bg, color: tint.fg }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span
            className={`text-[15px] font-semibold text-[#0D0F1C] ${
              compact ? "whitespace-nowrap" : ""
            }`}
          >
            {title}
          </span>
          {badge}
        </span>
        {subtitle && (
          <span
            className={`mt-0.5 block text-[13px] leading-snug text-[#4B5563] ${
              compact ? "truncate" : ""
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
      {trailing}
      {action && (
        <span className="hidden shrink-0 items-center rounded-lg border border-[#C7D2FE] bg-white px-3 py-1.5 text-sm font-semibold text-[#312E81] transition-colors group-hover:bg-[#EEF2FF] sm:inline-flex">
          {action}
        </span>
      )}
      <ChevronRight
        size={18}
        className="shrink-0 text-[#6B7280] transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-[#3730A3]"
      />
    </button>
  );
}

export function ProfileScreen({
  onNav,
  onBackToWebsite,
}: {
  onNav: (s: Screen) => void;
  onBackToWebsite?: () => void;
}) {
  const { products, authUser, setAuthUser, logout } = useLocalStore();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const email = authUser?.email?.trim() || "";
  const uploadImageMutation = useUploadUserImageMutation(email);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(() => {
    if (typeof window === "undefined" || !email) return null;
    const stored = localStorage.getItem(`pave_avatar_${email}`);
    if (stored && !isHttpUrl(stored)) {
      // Drop dead blob: URLs saved by older versions.
      localStorage.removeItem(`pave_avatar_${email}`);
      return null;
    }
    return stored || null;
  });
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const [avatarUploadSuccess, setAvatarUploadSuccess] = useState("");
  const profileQuery = useProfileQuery(
    email,
    Boolean(getToken() && isTokenValid(getToken())),
  );
  const updateProfileMutation = useUpdateProfileMutation(email);
  const accountDetailsQuery = useUserAccountDetailsQuery(false);
  const savingsQuery = useSavingsQuery(
    Boolean(getToken() && isTokenValid(getToken())),
  );
  const [activePanel, setActivePanel] = useState<ProfilePanel | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => localStorage.getItem("pave_notifications_enabled") !== "false",
  );
  const [savingsRemindersEnabled, setSavingsRemindersEnabled] = useState(
    () => localStorage.getItem("pave_savings_reminders_enabled") !== "false",
  );
  const [legalDoc, setLegalDoc] = useState<LegalSlug>("terms");
  const [profileForm, setProfileForm] = useState<UpdateProfilePayload>({
    phoneNumber: "",
    address: "",
    city: "",
    state: "",
  });
  const [profileSuccess, setProfileSuccess] = useState("");
  const profileUser = profileQuery.data?.user ?? authUser;
  const avatarSrc =
    avatarPreview ||
    (profileUser as any)?.image ||
    (profileUser as any)?.face ||
    (profileUser as any)?.profileImage ||
    (authUser as any)?.image ||
    (authUser as any)?.face;

  const [themePref, setThemePref] = useThemePreference();
  const ThemeIcon =
    themePref === "dark" ? Moon : themePref === "light" ? Sun : Monitor;
  const payingProductsCount = products.filter((p) => p.paid > 0).length;
  const fullName =
    [profileUser?.firstName, profileUser?.lastName]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(" ") ||
    profileUser?.fullName?.trim() ||
    "PAVEPADI Member";
  const profileEmail =
    profileUser?.email?.trim() || email || "Email not available";
  const kycStatus = profileUser?.kycStatus?.toLowerCase();
  const isKycVerified = kycStatus
    ? kycStatus === "approved" || kycStatus === "verified"
    : (profileUser?.isKycVerified ?? profileUser?.isVerified ?? false);
  const verificationLabel = kycStatus
    ? `KYC ${kycStatus.charAt(0).toUpperCase()}${kycStatus.slice(1)}`
    : isKycVerified
      ? "KYC Verified"
      : "KYC Pending";
  const kycChipLabel = isKycVerified
    ? "Verified"
    : kycStatus
      ? `${kycStatus.charAt(0).toUpperCase()}${kycStatus.slice(1)}`
      : "Pending";

  useEffect(() => {
    if (!activePanel) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePanel(null);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activePanel]);

  if (profileQuery.isLoading && !authUser) {
    return <ProfileScreenSkeleton />;
  }

  const openProfileEditor = () => {
    setProfileSuccess("");
    setProfileForm({
      phoneNumber:
        typeof profileUser?.phoneNumber === "string"
          ? profileUser.phoneNumber
          : "",
      address:
        typeof profileUser?.address === "string" ? profileUser.address : "",
      city: typeof profileUser?.city === "string" ? profileUser.city : "",
      state: typeof profileUser?.state === "string" ? profileUser.state : "",
    });
    setActivePanel("personal");
  };

  const saveProfile = () => {
    setProfileSuccess("");
    updateProfileMutation.mutate(profileForm, {
      onSuccess: (response) => {
        const updatedUser = response.user ?? {
          ...profileUser,
          ...profileForm,
        };
        setAuthUser(updatedUser);
        setProfileSuccess(response.message || "Profile updated successfully.");
        setActivePanel(null);
      },
    });
  };

  const openPanel = (panel: ProfilePanel) => {
    setActivePanel(panel);
    if (panel === "bank") void accountDetailsQuery.refetch();
  };

  const panelTitles: Record<ProfilePanel, string> = {
    personal: "Personal Information",
    kyc: "KYC & Verification",
    bank: "Bank Accounts",
    notifications: "Notifications",
    security: "Security & Password",
    help: "Help & Support",
    terms: "Terms & Privacy",
  };
  const panelDescriptions: Record<ProfilePanel, string> = {
    personal: "Review and update your contact details",
    kyc: "Check your identity verification status",
    bank: "View account details for transfers",
    notifications: "Choose which reminders you receive",
    security: "Manage sign-in protections",
    help: "Answers and guidance for using PAVEPADI",
    terms: "Important information about PAVEPADI services",
  };
  return (
    <div className="flex-1 overflow-y-auto">
      <div
        style={{
          background:
            "radial-gradient(circle at 85% -10%, rgba(99,102,241,0.45), transparent 55%), radial-gradient(circle at 5% 110%, rgba(16,185,129,0.18), transparent 50%), linear-gradient(145deg, #1E1B4B 0%, #3730A3 100%)",
        }}
        className="px-6 pt-14 pb-8 flex flex-col items-center"
      >
        <div className="relative mb-4 rounded-full ring-4 ring-white/20 shadow-xl shadow-black/25">
          <Avatar name={fullName} size={80} color="#6366F1" src={avatarSrc} />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/jpg,image/webp"
            className="hidden"
            onChange={(event) => {
              setAvatarUploadError("");
              setAvatarUploadSuccess("");
              const file = event.currentTarget.files?.[0];
              if (!file) return;

              const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/jpg",
                "image/webp",
              ];
              if (!allowedTypes.includes(file.type)) {
                setAvatarUploadError(
                  "Only JPEG, PNG, and WebP image formats are supported.",
                );
                event.currentTarget.value = "";
                return;
              }
              if (file.size > 5 * 1024 * 1024) {
                setAvatarUploadError("Profile image size must not exceed 5MB.");
                event.currentTarget.value = "";
                return;
              }

              const previewUrl = URL.createObjectURL(file);
              setAvatarPreview(previewUrl);

              uploadImageMutation.mutate(file, {
                onSuccess: async (data: any) => {
                  let savedImg = extractImageUrl(data);
                  if (!savedImg) {
                    // The upload reply only says "updated successfully" (no link).
                    // Ask the server for the saved profile and read the link there.
                    try {
                      const refreshed = await profileQuery.refetch();
                      savedImg = extractImageUrl(refreshed.data);
                    } catch {
                      savedImg = null;
                    }
                  }
                  if (savedImg) {
                    if (email) {
                      localStorage.setItem(`pave_avatar_${email}`, savedImg);
                    }
                    if (authUser) {
                      setAuthUser({
                        ...authUser,
                        image: savedImg,
                        face: savedImg,
                      });
                    }
                    setAvatarPreview(savedImg);
                    URL.revokeObjectURL(previewUrl);
                    setAvatarUploadSuccess(
                      "Profile photo updated successfully!",
                    );
                  } else {
                    // Server accepted the request but returned no image link:
                    // keep the preview for this session only, never claim success.
                    console.warn(
                      "uploadImage returned no image URL. Response keys:",
                      data && typeof data === "object"
                        ? Object.keys(data)
                        : typeof data,
                    );
                    setAvatarUploadError(
                      "Upload sent, but the server did not return an image link, so the photo may not be saved. Please try again or contact support.",
                    );
                  }
                },
                onError: (err) => {
                  setAvatarUploadError(
                    getApiErrorMessage(
                      err,
                      "Unable to upload your profile image.",
                    ),
                  );
                },
              });
              event.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            aria-label="Upload profile image"
            disabled={uploadImageMutation.isPending}
            onClick={() => imageInputRef.current?.click()}
            className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-white border-2 border-[#C7D2FE] flex items-center justify-center shadow-md cursor-pointer transition-transform duration-200 hover:scale-110 active:scale-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Camera size={15} className="text-[#3730A3]" />
          </button>
        </div>
        {uploadImageMutation.isPending && (
          <p className="text-white/90 text-sm mb-2" role="status">
            Uploading profile image...
          </p>
        )}
        {avatarUploadSuccess && (
          <p
            className="text-emerald-200 text-sm font-medium mb-2"
            role="status"
          >
            {avatarUploadSuccess}
          </p>
        )}
        {avatarUploadError && (
          <p
            className="text-red-100 text-sm font-medium mb-2 text-center"
            role="alert"
          >
            {avatarUploadError}
          </p>
        )}
        <h2
          className="text-white"
          style={{
            fontFamily: "var(--font-family-display)",
            fontWeight: 700,
            fontSize: 22,
          }}
        >
          {fullName}
        </h2>
        <p className="text-white/90 text-sm sm:text-base">{profileEmail}</p>
        {profileQuery.isError && (
          <p role="alert" className="mt-2 text-center text-sm text-red-100">
            Profile refresh failed:{" "}
            {getApiErrorMessage(
              profileQuery.error,
              "Unable to load your latest profile.",
            )}
          </p>
        )}
        {profileSuccess && (
          <p role="status" className="mt-2 text-center text-sm text-green-100">
            {profileSuccess}
          </p>
        )}
        <div className="mt-3">
          <Badge color={isKycVerified ? "green" : "gold"}>
            {verificationLabel}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-6 w-full max-w-md">
          {[
            [
              "Goals",
              savingsQuery.isLoading
                ? "..."
                : String(savingsQuery.data?.data.savings.length ?? 0),
            ],
            ["Products", String(payingProductsCount)],
          ].map(([k, v]) => (
            <div
              key={k}
              className="text-center rounded-2xl bg-white/10 ring-1 ring-inset ring-white/20 py-3 backdrop-blur-sm"
            >
              <div className="text-white font-bold text-2xl tabular-nums">
                {v}
              </div>
              <div className="text-white/90 text-sm font-medium">{k}</div>
            </div>
          ))}
        </div>
        {savingsQuery.isError && (
          <p role="alert" className="mt-3 text-center text-sm text-red-100">
            {getApiErrorMessage(
              savingsQuery.error,
              "Unable to load your savings summary.",
            )}
          </p>
        )}
      </div>

      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <h3
          className="mb-6 text-2xl font-bold text-[#0D0F1C]"
          style={{ fontFamily: "var(--font-family-display)" }}
        >
          Profile Settings
        </h3>
        <div className="stagger grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
          <section
            aria-labelledby="profile-account-heading"
            className="lg:col-start-1 lg:row-start-1"
          >
            <h4
              id="profile-account-heading"
              className="mb-3 text-base font-bold text-[#0D0F1C]"
            >
              Account
            </h4>
            <div className="flex flex-col gap-3">
              <ProfileRow
                icon={<User size={20} />}
                tint={{ bg: "#EEF2FF", fg: "#3730A3" }}
                title="Personal Information"
                subtitle="Edit your phone, address, city and state"
                trailing={
                  <span className="hidden sm:block">
                    <Avatar
                      name={fullName}
                      size={32}
                      color="#6366F1"
                      src={avatarSrc}
                    />
                  </span>
                }
                action="Edit"
                onClick={openProfileEditor}
              />
              <ProfileRow
                icon={<Shield size={20} />}
                tint={{ bg: "#ECFDF5", fg: "#047857" }}
                title="KYC & Verification"
                badge={
                  <Badge color={isKycVerified ? "green" : "gold"}>
                    {kycChipLabel}
                  </Badge>
                }
                subtitle={
                  isKycVerified
                    ? "Your identity has been verified"
                    : "Identity verification is not complete yet"
                }
                action={isKycVerified ? "View Details" : "Continue"}
                onClick={() => openPanel("kyc")}
              />
              <ProfileRow
                icon={<Landmark size={20} />}
                tint={{ bg: "#FFFBEB", fg: "#B45309" }}
                title="Bank Accounts"
                subtitle="View your PAVEPADI account details for transfers"
                action="View"
                onClick={() => openPanel("bank")}
              />
            </div>
          </section>

          <div className="flex flex-col gap-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <section aria-labelledby="profile-prefs-heading">
              <h4
                id="profile-prefs-heading"
                className="mb-3 text-base font-bold text-[#0D0F1C]"
              >
                Preferences & Security
              </h4>
              <div className="flex flex-col gap-3">
                <ProfileRow
                  icon={<Bell size={20} />}
                  tint={{ bg: "#F5F3FF", fg: "#7C3AED" }}
                  title="Notifications"
                  subtitle={`Push ${notificationsEnabled ? "on" : "off"} · Savings reminders ${savingsRemindersEnabled ? "on" : "off"}`}
                  onClick={() => openPanel("notifications")}
                />
                <ProfileRow
                  icon={<Lock size={20} />}
                  tint={{ bg: "#ECFEFF", fg: "#0E7490" }}
                  title="Security & Password"
                  subtitle="Reset your password and review security tips"
                  onClick={() => openPanel("security")}
                />
                <ProfileRow
                  icon={<Settings size={20} />}
                  tint={{ bg: "#EEF2FF", fg: "#4F46E5" }}
                  title="Settings"
                  subtitle="Install the app, security checks and account options"
                  onClick={() => onNav("settings")}
                />
                <ProfileRow
                  icon={<ThemeIcon size={20} />}
                  tint={{ bg: "#FFF7ED", fg: "#C2410C" }}
                  title="Appearance"
                  subtitle={`Theme: ${THEME_LABELS[themePref]}. Tap to change`}
                  action={THEME_LABELS[themePref]}
                  onClick={() =>
                    setThemePref(
                      THEME_ORDER[
                        (THEME_ORDER.indexOf(themePref) + 1) % THEME_ORDER.length
                      ],
                    )
                  }
                />
              </div>
            </section>

            <section aria-labelledby="profile-support-heading">
              <h4
                id="profile-support-heading"
                className="mb-3 text-base font-bold text-[#0D0F1C]"
              >
                Support & Actions
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ProfileRow
                  icon={<HelpCircle size={20} />}
                  tint={{ bg: "#F3F4F6", fg: "#374151" }}
                  title="Help & Support"
                  subtitle="FAQs & guidance"
                  compact
                  onClick={() => openPanel("help")}
                />
                <ProfileRow
                  icon={<BookOpen size={20} />}
                  tint={{ bg: "#F3F4F6", fg: "#374151" }}
                  title="Terms & Privacy"
                  subtitle="Legal policies"
                  compact
                  onClick={() => openPanel("terms")}
                />
              </div>
            </section>
          </div>
        <button
          type="button"
          onClick={() => {
            logout();
            onNav("login");
          }}
          className="flex w-full lg:-mt-5 lg:col-start-1 lg:row-start-2 items-center gap-4 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 transition-all duration-200 hover:bg-[#FEE2E2] hover:shadow-md active:scale-[0.99] cursor-pointer"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-[#FCA5A5]/60">
            <LogOut size={20} className="text-[#DC2626]" />
          </span>
          <span className="text-[15px] font-semibold text-[#B91C1C]">
            Sign Out
          </span>
        </button>
        </div>
      </div>
      <AnimatePresence>
        {activePanel && (
          <motion.div
            className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setActivePanel(null);
            }}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="profile-panel-title"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.24 }}
              className="flex h-full w-full max-w-xl flex-col bg-[#F7F8FF] shadow-2xl"
            >
              <header className="flex shrink-0 items-center justify-between border-b border-[#E2E6F3] bg-white px-5 py-4 sm:px-7">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#3730A3]">
                    {activePanel === "personal" && <User size={19} />}
                    {activePanel === "kyc" && <ShieldCheck size={19} />}
                    {activePanel === "bank" && <Landmark size={19} />}
                    {activePanel === "notifications" && <Bell size={19} />}
                    {activePanel === "security" && <Lock size={19} />}
                    {activePanel === "help" && <HelpCircle size={19} />}
                    {activePanel === "terms" && <FileText size={19} />}
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="profile-panel-title"
                      className="truncate text-base font-bold text-[#0D0F1C] sm:text-lg"
                      style={{ fontFamily: "var(--font-family-display)" }}
                    >
                      {panelTitles[activePanel]}
                    </h2>
                    <p className="text-[13px] text-[#4B5563]">
                      {panelDescriptions[activePanel]}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={() => setActivePanel(null)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F1F3FB] text-[#374151] transition-all duration-200 hover:bg-[#E0E7FF] hover:text-[#312E81] active:scale-90"
                >
                  <X size={18} />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto px-5 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-7 sm:pt-7 lg:pb-8">
                {activePanel === "personal" && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                        Account details
                      </p>
                      <p className="mt-2 font-semibold text-[#0D0F1C]">
                        {fullName}
                      </p>
                      <p className="mt-1 text-sm text-[#4B5563]">
                        {profileEmail}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5">
                      <h3 className="mb-4 text-sm font-bold text-[#0D0F1C]">
                        Contact information
                      </h3>
                      <div className="flex flex-col gap-4">
                        {(
                          [
                            ["phoneNumber", "Phone number"],
                            ["address", "Address"],
                            ["city", "City"],
                            ["state", "State"],
                          ] as const
                        ).map(([field, label]) => (
                          <Input
                            key={field}
                            label={label}
                            value={profileForm[field]}
                            onChange={(value: string) =>
                              setProfileForm((previous) => ({
                                ...previous,
                                [field]: value,
                              }))
                            }
                            placeholder={label}
                          />
                        ))}
                      </div>
                      {updateProfileMutation.isError && (
                        <p role="alert" className="mt-3 text-sm text-red-600">
                          {getApiErrorMessage(
                            updateProfileMutation.error,
                            "Unable to update your profile.",
                          )}
                        </p>
                      )}
                      <div className="mt-5">
                        <PaveBtn
                          onClick={saveProfile}
                          disabled={updateProfileMutation.isPending}
                        >
                          {updateProfileMutation.isPending ? (
                            <>
                              <Loader size={16} className="animate-spin" />
                              Saving...
                            </>
                          ) : (
                            "Save changes"
                          )}
                        </PaveBtn>
                      </div>
                    </div>
                  </div>
                )}

                {activePanel === "kyc" && (
                  <div className="space-y-4">
                    <section className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                            isKycVerified
                              ? "bg-emerald-50 text-emerald-600"
                              : "bg-amber-50 text-amber-600"
                          }`}
                        >
                          {isKycVerified ? (
                            <CheckCircle2 size={21} />
                          ) : (
                            <ShieldCheck size={21} />
                          )}
                        </div>
                        <div>
                          <p className="text-[13px] text-[#4B5563]">
                            Verification status
                          </p>
                          <p className="mt-0.5 font-bold text-[#0D0F1C]">
                            {verificationLabel}
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-[#4B5563]">
                        Identity verification helps protect your account and
                        unlocks access to PAVEPADI services that require
                        verified details.
                      </p>
                    </section>
                    <section className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5">
                      <h3 className="font-semibold text-[#0D0F1C]">
                        Verification steps
                      </h3>
                      <ul className="mt-4 space-y-3 text-sm text-[#4B5563]">
                        {[
                          "Identity details",
                          "Identity document",
                          "Selfie check",
                        ].map((step, index) => (
                          <li key={step} className="flex items-center gap-3">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-[#3730A3]">
                              {index + 1}
                            </span>
                            {step}
                          </li>
                        ))}
                      </ul>
                    </section>
                    <PaveBtn
                      onClick={() => {
                        setActivePanel(null);
                        onNav(isKycVerified ? "kyc-approved" : "kyc-welcome");
                      }}
                    >
                      {isKycVerified
                        ? "View verification"
                        : "Continue verification"}
                    </PaveBtn>
                  </div>
                )}

                {activePanel === "bank" && (
                  <section
                    className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5"
                    aria-live="polite"
                  >
                    <div className="mb-5 flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <Landmark size={21} />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#0D0F1C]">
                          PAVEPADI account
                        </h3>
                        <p className="text-[13px] text-[#4B5563]">
                          Account details for transfers
                        </p>
                      </div>
                    </div>
                    {accountDetailsQuery.isFetching && (
                      <p role="status" className="text-sm text-[#4B5563]">
                        Loading account details...
                      </p>
                    )}
                    {accountDetailsQuery.isError && (
                      <p role="alert" className="text-sm text-red-600">
                        {getApiErrorMessage(
                          accountDetailsQuery.error,
                          "Unable to load account details.",
                        )}
                      </p>
                    )}
                    {accountDetailsQuery.data && (
                      <dl className="divide-y divide-[#F1F3FB]">
                        <div className="flex justify-between gap-4 py-3">
                          <dt className="text-sm text-[#4B5563]">
                            Account name
                          </dt>
                          <dd className="text-right text-sm font-semibold text-[#0D0F1C]">
                            {accountDetailsQuery.data.user?.accountName ||
                              "Not available"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 py-3">
                          <dt className="text-sm text-[#4B5563]">
                            Account number
                          </dt>
                          <dd className="text-right font-mono text-sm font-semibold text-[#0D0F1C]">
                            {accountDetailsQuery.data.user?.accountNumber ||
                              "Not available"}
                          </dd>
                        </div>
                      </dl>
                    )}
                    {!accountDetailsQuery.isFetching &&
                      !accountDetailsQuery.isError &&
                      !accountDetailsQuery.data && (
                        <p className="text-sm text-[#4B5563]">
                          No account details are available yet.
                        </p>
                      )}
                  </section>
                )}

                {activePanel === "notifications" && (
                  <div className="space-y-3">
                    {[
                      {
                        label: "Push notifications",
                        description:
                          "Receive updates about account activity and transactions.",
                        value: notificationsEnabled,
                        toggle: () =>
                          setNotificationsEnabled((previous) => {
                            const next = !previous;
                            localStorage.setItem(
                              "pave_notifications_enabled",
                              String(next),
                            );
                            return next;
                          }),
                      },
                      {
                        label: "Savings reminders",
                        description:
                          "Get reminders when scheduled savings contributions are due.",
                        value: savingsRemindersEnabled,
                        toggle: () =>
                          setSavingsRemindersEnabled((previous) => {
                            const next = !previous;
                            localStorage.setItem(
                              "pave_savings_reminders_enabled",
                              String(next),
                            );
                            return next;
                          }),
                      },
                    ].map((setting) => (
                      <div
                        key={setting.label}
                        className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5"
                      >
                        <div>
                          <h3 className="text-[15px] font-semibold text-[#0D0F1C]">
                            {setting.label}
                          </h3>
                          <p className="mt-1 text-[13px] leading-relaxed text-[#4B5563]">
                            {setting.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={setting.value}
                          aria-label={setting.label}
                          onClick={setting.toggle}
                          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ${
                            setting.value ? "bg-emerald-600" : "bg-slate-500"
                          }`}
                        >
                          <span
                            className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                              setting.value ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                    <p className="px-1 text-[13px] leading-relaxed text-[#4B5563]">
                      These preferences are saved on this device.
                    </p>
                  </div>
                )}

                {activePanel === "security" && (
                  <div className="space-y-4">
                    <section className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-5">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                          <Lock size={18} />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-[#0D0F1C]">
                            Password
                          </h3>
                          <p className="mt-1 text-[13px] leading-relaxed text-[#4B5563]">
                            Reset your password using the email associated with
                            your account.
                          </p>
                        </div>
                      </div>
                      <div className="mt-4">
                        <PaveBtn
                          variant="outline"
                          onClick={() => {
                            setActivePanel(null);
                            onNav("forgot-password");
                          }}
                        >
                          Reset password
                        </PaveBtn>
                      </div>
                    </section>
                    <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm leading-relaxed text-indigo-900">
                      <ShieldCheck size={18} className="mt-0.5 shrink-0" />
                      Never share your password or one-time verification codes.
                    </div>
                  </div>
                )}

                {activePanel === "help" && (
                  <div className="space-y-5">
                    <section className="rounded-2xl bg-linear-to-br from-[#1E1B4B] to-[#3730A3] p-5 text-white">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                          <HelpCircle size={22} />
                        </div>
                        <div>
                          <h3 className="font-bold">How can we help?</h3>
                          <p className="mt-1 text-sm text-white/90">
                            Find quick answers about using PAVEPADI.
                          </p>
                        </div>
                      </div>
                    </section>
                    <HelpCenterView />
                  </div>
                )}

                {activePanel === "terms" && (
                  <div className="space-y-5">
                    <section className="rounded-2xl bg-linear-to-br from-[#1E1B4B] to-[#3730A3] p-5 text-white">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                          <BookOpen size={22} />
                        </div>
                        <div>
                          <h3 className="font-bold">Terms & Privacy</h3>
                          <p className="mt-1 text-sm text-white/90">
                            Key information for using PAVEPADI.
                          </p>
                        </div>
                      </div>
                    </section>
                    <div
                      role="tablist"
                      aria-label="Legal documents"
                      className="grid grid-cols-3 gap-1 rounded-xl bg-[#EEF0FA] p-1"
                    >
                      {(["terms", "privacy", "cookies"] as const).map(
                        (slug) => (
                          <button
                            key={slug}
                            type="button"
                            role="tab"
                            aria-selected={legalDoc === slug}
                            onClick={() => setLegalDoc(slug)}
                            className={`rounded-lg px-2 py-2.5 text-sm font-bold transition-all duration-200 ${
                              legalDoc === slug
                                ? "bg-white text-[#312E81] shadow-sm"
                                : "text-[#4B5563] hover:bg-white/60 hover:text-[#312E81]"
                            }`}
                          >
                            {LEGAL_DOCUMENTS[slug].title
                              .replace(" of Service", "")
                              .replace(" Policy", "")}
                          </button>
                        ),
                      )}
                    </div>
                    <div className="rounded-2xl border border-[#E2E6F3] bg-white shadow-[var(--shadow-card)] p-4">
                      <LegalDocumentView doc={LEGAL_DOCUMENTS[legalDoc]} />
                    </div>
                    <a
                      href={`/${legalDoc}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center text-sm font-semibold text-[#312E81] underline underline-offset-4 hover:text-[#3730A3]"
                    >
                      Open this page on its own
                    </a>
                  </div>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SettingsScreen({ onNav }: { onNav: (s: Screen) => void }) {
  const { authUser, logout } = useLocalStore();
  const [themePref, setThemePref] = useThemePreference();
  const [notifications, setNotifications] = useState(
    () => localStorage.getItem("pave_notifications_enabled") !== "false",
  );
  const [savingsReminder, setSavingsReminder] = useState(
    () => localStorage.getItem("pave_savings_reminders_enabled") !== "false",
  );
  const [mfaToken, setMfaToken] = useState("");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [securityAnswerOpen, setSecurityAnswerOpen] = useState(false);
  const [mfaOpen, setMfaOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [securityMessage, setSecurityMessage] = useState("");
  const [mfaMessage, setMfaMessage] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const mfaMutation = useVerifyMfaTokenMutation();
  const securityAnswerMutation = useVerifySecurityAnswerMutation();
  const deleteAccountMutation = useDeleteUserAccountMutation();
  const [deleteAccountError, setDeleteAccountError] = useState("");
  const { setAuthUser } = useLocalStore();
  const userId =
    (typeof authUser?.id === "string" && authUser.id) ||
    (typeof authUser?._id === "string" && authUser._id) ||
    extractUserIdFromToken(getToken()) ||
    "";

  const verifyAnswer = () => {
    if (!securityAnswer.trim()) return;
    setSecurityMessage("");
    securityAnswerMutation.mutate(
      { userId, answer: securityAnswer.trim() },
      {
        onSuccess: (res: any) => {
          setSecurityMessage(
            res?.message || "Security question & answer verified successfully.",
          );
          if (res?.token) {
            setToken(res.token);
          }
          if (res?.user) {
            setAuthUser(res.user);
          }
        },
      },
    );
  };

  const verifyMfa = () => {
    if (!mfaToken.trim()) return;
    setMfaMessage("");
    mfaMutation.mutate(
      { token: mfaToken.trim(), userId },
      {
        onSuccess: (res: any) => {
          setMfaToken("");
          setMfaMessage(
            res?.message || "MFA TOTP token verified successfully.",
          );
          if (res?.token) {
            setToken(res.token);
          }
          if (res?.user) {
            setAuthUser(res.user);
          }
        },
      },
    );
  };

  const confirmDeleteAccount = () => {
    const email = authUser?.email?.trim();
    if (!email) {
      setDeleteAccountError(
        "Your account email is unavailable. Sign in again before deleting your account.",
      );
      setShowDeleteModal(false);
      return;
    }

    setDeleteAccountError("");
    deleteAccountMutation.mutate(email, {
      onSuccess: () => {
        setShowDeleteModal(false);
        logout();
        onNav("login");
      },
      onError: (error) => {
        setShowDeleteModal(false);
        setDeleteAccountError(
          getApiErrorMessage(error, "Unable to update account delete status."),
        );
      },
    });
  };

  const deleteAccount = () => {
    const email = authUser?.email?.trim();
    if (!email) {
      setDeleteAccountError(
        "Your account email is unavailable. Sign in again before deleting your account.",
      );
      return;
    }
    setDeleteAccountError("");
    setShowDeleteModal(true);
  };

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <ScreenHeader title="Settings" onBack={() => onNav("profile")} />
      <div className="flex-1 px-6 py-6 flex flex-col gap-4 w-full max-w-2xl mx-auto stagger">
        <InstallAppButton />
        <section
          aria-labelledby="appearance-heading"
          className="pave-card !rounded-xl p-4"
        >
          <div
            id="appearance-heading"
            className="text-[15px] font-semibold text-[#0D0F1C]"
          >
            Appearance
          </div>
          <div className="mb-3 text-[13px] text-[#4B5563]">
            Choose a light or dark look, or follow your device.
          </div>
          <div
            role="radiogroup"
            aria-labelledby="appearance-heading"
            className="grid grid-cols-3 gap-2"
          >
            {(
              [
                ["light", "Light", Sun],
                ["dark", "Dark", Moon],
                ["system", "Device", Monitor],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={themePref === value}
                onClick={() => setThemePref(value)}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${themePref === value ? "border-[#3730A3] bg-[#3730A3] text-white" : "border-[#E2E6F3] bg-white text-[#374151] hover:bg-[#F5F6FD]"}`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        </section>
        {[
          {
            label: "Push Notifications",
            desc: "Get alerts for transactions & reminders",
            val: notifications,
            set: setNotifications,
          },
          {
            label: "Savings Reminders",
            desc: "Get notified when deposits are due",
            val: savingsReminder,
            set: setSavingsReminder,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="pave-card !rounded-xl flex items-center justify-between gap-4 p-4"
          >
            <div>
              <div className="text-[15px] font-semibold text-[#0D0F1C]">
                {s.label}
              </div>
              <div className="text-[13px] text-[#4B5563]">{s.desc}</div>
            </div>
            <button
              onClick={() => {
                const next = !s.val;
                s.set(next);
                localStorage.setItem(
                  s.label === "Push Notifications"
                    ? "pave_notifications_enabled"
                    : "pave_savings_reminders_enabled",
                  String(next),
                );
              }}
              aria-pressed={s.val}
              className={`relative w-11 h-6 shrink-0 rounded-full transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ${s.val ? "bg-emerald-600" : "bg-slate-500"}`}
            >
              <div
                className={`absolute left-1 top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${s.val ? "translate-x-5" : "translate-x-0"}`}
              />
            </button>
          </div>
        ))}
        <div className="pave-card !rounded-xl overflow-hidden">
          {[
            ["Change PIN", "#3730A3"],
            ["Change Password", "#3730A3"],
            ["Two-Factor Auth", "#047857"],
            ["Question & Answer Security", "#047857"],
            ["Active Sessions", "#374151"],
          ].map(([label, color]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (label === "Change PIN") {
                  setPinOpen((open) => !open);
                } else if (label === "Two-Factor Auth") {
                  setMfaOpen((open) => !open);
                  setMfaMessage("");
                } else if (label === "Question & Answer Security") {
                  setSecurityAnswerOpen((open) => !open);
                  setSecurityMessage("");
                }
              }}
              className="group w-full flex items-center justify-between px-4 py-4 hover:bg-[#F5F6FD] border-b border-[#EDF0FA] last:border-0 cursor-pointer transition-colors duration-200"
            >
              <span
                className="text-[15px] font-semibold"
                style={{ color: color as string }}
              >
                {label}
              </span>
              <ChevronRight
                size={18}
                className="text-[#6B7280] transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-[#3730A3]"
              />
            </button>
          ))}
        </div>
        {pinOpen && <PinSettings />}
        {mfaOpen && (
          <section className="pave-card !rounded-xl p-4 animate-scale-in">
            <h3 className="mb-1 text-[15px] font-semibold text-[#0D0F1C]">
              Verify MFA token
            </h3>
            <p className="mb-3 text-[13px] text-[#4B5563]">
              Enter the TOTP code from your authenticator app.
            </p>
            <Input
              label="MFA token"
              value={mfaToken}
              onChange={setMfaToken}
              placeholder="Enter your TOTP code"
            />
            {mfaMutation.isError && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {getApiErrorMessage(
                  mfaMutation.error,
                  "Unable to verify the MFA token.",
                )}
              </p>
            )}
            {mfaMessage && (
              <p role="status" className="mt-2 text-sm text-green-700">
                {mfaMessage}
              </p>
            )}
            <div className="mt-3">
              <PaveBtn
                onClick={verifyMfa}
                disabled={!mfaToken.trim() || mfaMutation.isPending}
              >
                {mfaMutation.isPending ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify MFA Token"
                )}
              </PaveBtn>
            </div>
          </section>
        )}
        {securityAnswerOpen && (
          <section className="pave-card !rounded-xl p-4 animate-scale-in">
            <h3 className="mb-1 text-[15px] font-semibold text-[#0D0F1C]">
              Verify security answer
            </h3>
            <p className="mb-3 text-[13px] text-[#4B5563]">
              Enter the answer to the security question on your account.
            </p>
            <Input
              label="Security answer"
              value={securityAnswer}
              onChange={setSecurityAnswer}
              placeholder="Enter your answer"
            />
            {!userId && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                Your account ID is unavailable. Sign in again before verifying.
              </p>
            )}
            {securityAnswerMutation.isError && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {getApiErrorMessage(
                  securityAnswerMutation.error,
                  "Unable to verify the security answer.",
                )}
              </p>
            )}
            {securityMessage && (
              <p role="status" className="mt-2 text-sm text-green-700">
                {securityMessage}
              </p>
            )}
            <div className="mt-3">
              <PaveBtn
                onClick={verifyAnswer}
                disabled={
                  !userId ||
                  !securityAnswer.trim() ||
                  securityAnswerMutation.isPending
                }
              >
                {securityAnswerMutation.isPending ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify Security Answer"
                )}
              </PaveBtn>
            </div>
          </section>
        )}
        <section className="rounded-xl border border-red-300 bg-red-50/40 p-4">
          <h3 className="mb-1 text-[15px] font-semibold text-red-800">
            Deactivate account
          </h3>
          <p className="mb-3 text-[13px] text-[#4B5563]">
            Submitting this request deactivates and blocks your PAVEPADI account
            on the server, halting active sessions and wallet access.
          </p>
          {deleteAccountError && (
            <p role="alert" className="mb-3 text-sm text-red-600">
              {deleteAccountError}
            </p>
          )}
          <PaveBtn
            variant="danger"
            onClick={deleteAccount}
            disabled={deleteAccountMutation.isPending}
          >
            {deleteAccountMutation.isPending ? (
              <>
                <Loader size={16} className="animate-spin" />
                Updating account...
              </>
            ) : (
              "Deactivate Account"
            )}
          </PaveBtn>
        </section>
        <div className="bg-[#F1F3FB] rounded-xl p-3 text-center text-[13px] text-[#4B5563]">
          {userId
            ? `PAVEPADI · Member ID: ${userId.length > 12 ? `${userId.slice(0, 6)}…${userId.slice(-4)}` : userId}`
            : "PAVEPADI"}
        </div>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-fade-in">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-account-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-red-100 animate-scale-in"
          >
            <div className="flex items-center gap-3 text-red-600 mb-3">
              <AlertTriangle size={24} />
              <h3 id="deactivate-account-title" className="text-lg font-bold">
                Deactivate PAVEPADI Account
              </h3>
            </div>
            <p className="text-[15px] text-[#374151] leading-relaxed mb-4">
              Are you sure you want to deactivate your account? This action
              toggles your account status to blocked on the server, halts active
              sessions, and signs you out. Once deactivated, logging in is
              disabled until unblocked by support.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleteAccountMutation.isPending}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteAccount}
                disabled={deleteAccountMutation.isPending}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {deleteAccountMutation.isPending ? (
                  <>
                    <Loader size={16} className="animate-spin" />{" "}
                    Deactivating...
                  </>
                ) : (
                  "Yes, Deactivate Account"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
