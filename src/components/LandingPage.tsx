import React, { useState, useRef, useEffect } from "react";
import { api } from "../api";
import { User } from "../types";
import { staggerChildren } from "../lib/motion";
import AboutFounder from "./AboutFounder";
import { BookOpen, Shield, Heart, Lock, User as UserIcon, Mail, Phone, Calendar, ArrowRight, Loader } from "lucide-react";

interface LandingPageProps {
  onLoginSuccess: (user: User) => void;
  onEnterGuestMode: (legacyKey: string, familyMemberName: string) => Promise<void>;
}

export default function LandingPage({ onLoginSuccess, onEnterGuestMode }: LandingPageProps) {
  const introFeaturesRef = useRef<HTMLDivElement>(null);
  const authCardRef = useRef<HTMLDivElement>(null);
  // Orchestrated entrance: feature cards cascade in, auth card follows
  useEffect(() => {
    staggerChildren(introFeaturesRef.current, 90);
    staggerChildren(authCardRef.current, 80);
  }, []);
  const [isLogin, setIsLogin] = useState(true);
  const [isFamilyMode, setIsFamilyMode] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");

  // Family Mode states
  const [familyName, setFamilyName] = useState("");
  const [familyKey, setFamilyKey] = useState("");

  // Forgot Password / OTP Login States
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [recoverySuccessMessage, setRecoverySuccessMessage] = useState("");
  const [emailPreviewUrl, setEmailPreviewUrl] = useState<string | null>(null);

  // Registration email verification
  const [pendingRegistrationEmail, setPendingRegistrationEmail] = useState<string | null>(null);
  const [registrationOtp, setRegistrationOtp] = useState("");

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail) {
      setError("Please enter your email address.");
      return;
    }
    setError("");
    setRecoverySuccessMessage("");
    setEmailPreviewUrl(null);
    setLoading(true);
    try {
      const result = await api.forgotPassword(recoveryEmail);
      setRecoverySuccessMessage(result.message);
      if (result.previewUrl) {
        setEmailPreviewUrl(result.previewUrl);
      }
      setIsOtpStep(true);
    } catch (err: any) {
      setError(err.message || "We couldn't start password recovery. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode) {
      setError("Please enter the 6-digit confirmation code.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const user = await api.confirmLogin(recoveryEmail, otpCode);
      onLoginSuccess(user);
    } catch (err: any) {
      setError(err.message || "That code didn't match. Please check your email and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFamilySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyName || !familyKey) {
      setError("Please enter both your name and the Legacy Key.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await onEnterGuestMode(familyKey, familyName);
    } catch (err: any) {
      setError(err.message || "That key didn't match. Please double-check it and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isLogin) {
        if (!email || !password) {
          throw new Error("Please fill in all fields.");
        }
        const user = await api.login({ email, password });
        onLoginSuccess(user);
      } else {
        if (!name || !email || !password || !dob) {
          throw new Error("Name, Email, Password, and Date of Birth are required.");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const result = await api.register({ name, email, password, dob, phone });
        if (result?.pending) {
          setPendingRegistrationEmail(result.email || email);
          setRegistrationOtp("");
          setRecoverySuccessMessage("We sent a 6-digit verification code to your email.");
        } else {
          onLoginSuccess(result);
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRegistrationEmail || !registrationOtp) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const user = await api.confirmRegistration(pendingRegistrationEmail, registrationOtp);
      onLoginSuccess(user);
    } catch (err: any) {
      setError(err.message || "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendRegistrationOtp = async () => {
    if (!pendingRegistrationEmail) return;
    setError("");
    setLoading(true);
    try {
      const result = await api.resendRegistrationOtp(pendingRegistrationEmail);
      setRecoverySuccessMessage(result.message || "Verification code sent.");
    } catch (err: any) {
      setError(err.message || "Could not resend code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="landing-container" className="min-h-screen bg-[#F7F4ED] text-[#1E2521] font-sans">
      {/* Landing Navigation */}
      <header id="landing-nav" className="sticky top-0 z-50 border-b border-[#E5E5E1] bg-[#F7F4ED]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 md:px-10">
          <a href="#landing-container" className="flex items-center gap-2.5" aria-label="LifeBook home">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-sm">
              <img src="/logo.png" alt="" className="h-full w-full rounded-full object-cover" />
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight text-[#1E2521]">LifeBook</span>
          </a>
          <nav aria-label="Landing navigation" className="flex items-center gap-6">
            <a
              href="#about"
              className="text-sm font-medium text-[#454A46] transition-colors duration-200 hover:text-[#315C4A] motion-reduce:transition-none"
            >
              About
            </a>
            <a
              href="#landing-auth"
              className="rounded-[10px] bg-[#315C4A] px-4 py-2 text-sm font-medium text-[#FCFBF7] transition-colors duration-200 hover:bg-[#27493A] motion-reduce:transition-none"
            >
              Sign in
            </a>
          </nav>
        </div>
      </header>

      <div id="landing-hero" className="flex min-h-[calc(100vh-4rem)] flex-col md:flex-row">
      {/* Visual / Introduction Side */}
      <div id="landing-intro" className="flex-1 min-w-0 p-8 md:p-14 lg:p-16 flex flex-col justify-between bg-gradient-to-br from-[#1C3326] via-[#172B20] to-[#112018] text-white">
        <div id="landing-brand-logo" className="flex items-center gap-3 animate-fade-in">
          <div className="w-11 h-11 rounded-full overflow-hidden bg-white p-0.5 flex items-center justify-center flex-shrink-0 shadow-md">
            <img src="/logo.png" alt="LifeBook Logo" className="w-full h-full object-cover rounded-full" />
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-serif font-semibold tracking-tight text-white">LifeBook</span>
            <span className="text-xs text-white/65">Your life. Your legacy. Forever.</span>
          </div>
        </div>

        <div id="intro-hero" className="my-auto py-10 max-w-lg animate-rise-in">
          <h1 className="text-4xl lg:text-[2.75rem] font-serif font-medium text-white mb-4 leading-[1.15] tracking-tight">
            Preserve your life story.
            <br />
            Secure your legacy.
          </h1>
          <p className="text-white/75 text-sm mb-8 leading-relaxed">
            A calm, private space to capture personal memories, shape your life timeline, schedule milestone messages for loved ones, and safeguard important documents.
          </p>

          <div id="intro-features" ref={introFeaturesRef} className="space-y-3">
            <div className="flex items-start gap-3.5 p-4 bg-white/[0.04] border border-white/10 rounded-[16px] transition-colors hover:bg-white/[0.07]">
              <div className="w-9 h-9 bg-white/[0.08] border border-white/10 text-[#9ED0B6] rounded-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
                <Heart className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-sans text-sm font-medium text-white">Empathetic Memory Vault</h4>
                <p className="text-white/65 text-xs mt-0.5 leading-relaxed">Log photos, videos, and oral stories with an interactive companion.</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5 p-4 bg-white/[0.04] border border-white/10 rounded-[16px] transition-colors hover:bg-white/[0.07]">
              <div className="w-9 h-9 bg-white/[0.08] border border-white/10 text-[#9ED0B6] rounded-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-sans text-sm font-medium text-white">Biography Generator</h4>
                <p className="text-white/65 text-xs mt-0.5 leading-relaxed">Turn timeline details into an elegant, printable narrative book.</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5 p-4 bg-white/[0.04] border border-white/10 rounded-[16px] transition-colors hover:bg-white/[0.07]">
              <div className="w-9 h-9 bg-white/[0.08] border border-white/10 text-[#9ED0B6] rounded-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-sans text-sm font-medium text-white">Private Legacy Capsule</h4>
                <p className="text-white/65 text-xs mt-0.5 leading-relaxed">Safeguard medical documents, wills, and credentials privately.</p>
              </div>
            </div>
          </div>
        </div>

        <div id="intro-footer" className="text-xs text-white/45">
          © 2026 LifeBook Inc. Protecting your digital memoirs with privacy and care.
        </div>
      </div>

      {/* Auth Form Side */}
      <div id="landing-auth" className="flex-1 min-w-0 scroll-mt-16 p-8 md:p-14 lg:p-16 flex flex-col justify-center bg-[#F7F4ED]">
        <div ref={authCardRef} className="max-w-[380px] w-full mx-auto space-y-5">
          <div id="auth-header" className="text-left">
            <h2 className="text-3xl font-serif font-medium text-[#1E2521] tracking-tight">
              {isFamilyMode 
                ? "Family member access" 
                : forgotPasswordMode
                  ? "Account recovery"
                  : pendingRegistrationEmail
                    ? "Verify your email"
                  : isLogin 
                    ? "Welcome back" 
                    : "Create your account"}
            </h2>
            <p className="text-[#6B6F6C] text-xs mt-1.5 leading-relaxed">
              {isFamilyMode
                ? "Enter your name and the legacy key generated by the book owner to view their chronicles."
                : forgotPasswordMode
                  ? isOtpStep
                    ? "Verify the 6-digit confirmation code sent to your inbox to log in."
                    : "Enter your registered email address to recover your password and login."
                  : pendingRegistrationEmail
                    ? `Enter the 6-digit code sent to ${pendingRegistrationEmail} to activate your account.`
                  : isLogin 
                    ? "Sign in to continue writing and exploring your life story." 
                    : "Create a private space to preserve your memoirs for future generations."}
            </p>
          </div>

          {error && (
            <div id="auth-error" className="p-4 bg-[#B4543E]/10 border border-[#B4543E] text-[#B4543E] rounded-[16px] text-xs font-semibold">
              {error}
            </div>
          )}

          {isFamilyMode ? (
            <form id="family-auth-form" onSubmit={handleFamilySubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#8A8F8B] uppercase tracking-wider">Your Full Name</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                    <UserIcon className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="E.g., Jane Smith"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#FCFBF7] border border-[#E5E5E1] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#315C4A] focus:ring-1 focus:ring-[#315C4A]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#8A8F8B] uppercase tracking-wider">Owner's Legacy Key</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={familyKey}
                    onChange={(e) => setFamilyKey(e.target.value)}
                    placeholder="E.g., LB-15081990-A1B2C3"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#FCFBF7] border border-[#E5E5E1] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#315C4A] focus:ring-1 focus:ring-[#315C4A] font-mono font-bold tracking-wider"
                  />
                </div>
              </div>

              <button
                id="submit-family-btn"
                type="submit"
                disabled={loading}
                className="w-full py-3 mt-4 bg-[#315C4A] hover:bg-[#27493A] text-[#FCFBF7] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {loading ? (
                  <Loader className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Enter Legacy Vault</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError("");
                  setIsFamilyMode(false);
                }}
                className="w-full py-3 border border-[#E5E5E1] hover:bg-[#FCFBF7] bg-[#FCFBF7] text-[#1E2521] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>Go Back to Owner Sign In</span>
              </button>
            </form>
          ) : pendingRegistrationEmail ? (
            <form id="register-verify-form" onSubmit={handleConfirmRegistration} className="space-y-4">
              {recoverySuccessMessage && (
                <div className="p-4 bg-[#4E7A64]/10 border border-[#4E7A64] text-[#2F6B57] rounded-[16px] text-xs font-semibold leading-relaxed">
                  {recoverySuccessMessage}
                </div>
              )}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#8A8F8B] uppercase tracking-wider">6-Digit Verification Code</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={registrationOtp}
                    onChange={(e) => setRegistrationOtp(e.target.value)}
                    placeholder="E.g., 123456"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#FCFBF7] border border-[#E5E5E1] rounded-[10px] text-[#1E2521] text-sm font-mono tracking-widest focus:outline-none focus:border-[#315C4A] focus:ring-1 focus:ring-[#315C4A] placeholder:font-sans placeholder:tracking-normal"
                  />
                </div>
                <p className="text-[10px] text-[#8A8F8B] leading-relaxed italic">Check your inbox/spam for the code from LifeBook.</p>
              </div>
              <button
                id="submit-register-verify-btn"
                type="submit"
                disabled={loading}
                className="w-full py-3 mt-4 bg-[#315C4A] hover:bg-[#27493A] text-[#FCFBF7] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {loading ? <Loader className="w-4 h-4 animate-spin" /> : (<><span>Verify & Create Account</span><ArrowRight className="w-4 h-4" /></>)}
              </button>
              <div className="flex gap-4">
                <button type="button" onClick={handleResendRegistrationOtp} className="flex-1 py-2.5 border border-[#E5E5E1] hover:bg-[#FCFBF7] bg-[#FCFBF7] text-[#1E2521] rounded-[10px] text-sm font-medium cursor-pointer transition-colors">Resend Code</button>
                <button type="button" onClick={() => { setError(""); setRecoverySuccessMessage(""); setPendingRegistrationEmail(null); setRegistrationOtp(""); }} className="flex-1 py-2.5 border border-[#E5E5E1] hover:bg-[#FCFBF7] bg-[#FCFBF7] text-[#1E2521] rounded-[10px] text-sm font-medium cursor-pointer transition-colors">Back</button>
              </div>
            </form>
          ) : forgotPasswordMode ? (
            <>
              {recoverySuccessMessage && (
                <div id="recovery-success" className="p-4 bg-[#4E7A64]/10 border border-[#4E7A64] text-[#34D399] rounded-[16px] text-xs font-semibold leading-relaxed">
                  {recoverySuccessMessage}
                </div>
              )}

              {isOtpStep ? (
                <form id="confirm-login-form" onSubmit={handleConfirmLoginSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#8A8F8B] uppercase tracking-wider">6-Digit Confirmation Code</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="E.g., 123456"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#FCFBF7] border border-[#E5E5E1] rounded-[10px] text-[#1E2521] text-sm font-mono tracking-widest focus:outline-none focus:border-[#315C4A] focus:ring-1 focus:ring-[#315C4A] placeholder:font-sans placeholder:tracking-normal"
                      />
                    </div>
                    <p className="text-[10px] text-[#8A8F8B] leading-relaxed italic">
                      Please check your email. If you don't receive it shortly, check your spam folder.
                    </p>
                  </div>

                  {emailPreviewUrl && (
                    <div className="p-4 bg-[#315C4A]/10 border border-[#315C4A] text-[#FBBF24] rounded-[16px] text-xs space-y-2">
                      <p className="font-medium uppercase tracking-[0.12em] text-[9px] text-[#315C4A]">
                        [Test Mode] Automatic Email Delivery Interceptor
                      </p>
                      <p className="leading-relaxed text-[11px]">
                        Since this is a simulated sandbox environment, the system has dispatched a test Ethereal message containing your credentials and code.
                      </p>
                      <a
                        href={emailPreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E2521] hover:underline uppercase tracking-wide bg-[#FCFBF7] px-2.5 py-1.5 border border-[#E5E5E1] shadow-xs"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Open Sent Email Preview ↗</span>
                      </a>
                    </div>
                  )}

                  <button
                    id="submit-confirm-login-btn"
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 mt-4 bg-[#315C4A] hover:bg-[#27493A] text-[#FCFBF7] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>Confirm Login & Enter</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setRecoverySuccessMessage("");
                        setIsOtpStep(false);
                        setOtpCode("");
                      }}
                      className="flex-1 py-2.5 border border-[#E5E5E1] hover:bg-[#FCFBF7] bg-[#FCFBF7] text-[#1E2521] rounded-[10px] text-sm font-medium flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <span>Resend Email</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setRecoverySuccessMessage("");
                        setForgotPasswordMode(false);
                        setIsOtpStep(false);
                        setOtpCode("");
                        setRecoveryEmail("");
                        setEmailPreviewUrl(null);
                      }}
                      className="flex-1 py-2.5 border border-[#E5E5E1] hover:bg-[#FCFBF7] bg-[#FCFBF7] text-[#1E2521] rounded-[10px] text-sm font-medium flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <span>Cancel</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form id="forgot-password-form" onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#8A8F8B] uppercase tracking-wider">Registered Email Address</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                        <Mail className="w-4 h-4" />
                      </span>
                      <input
                        type="email"
                        required
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="john@example.com"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#FCFBF7] border border-[#E5E5E1] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#315C4A] focus:ring-1 focus:ring-[#315C4A]"
                      />
                    </div>
                  </div>

                  <button
                    id="submit-forgot-password-btn"
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 mt-4 bg-[#315C4A] hover:bg-[#27493A] text-[#FCFBF7] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>Send Recovery Email</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setRecoverySuccessMessage("");
                      setForgotPasswordMode(false);
                      setIsOtpStep(false);
                      setRecoveryEmail("");
                      setEmailPreviewUrl(null);
                    }}
                    className="w-full py-3 border border-[#E5E5E1] hover:bg-[#FCFBF7] bg-[#FCFBF7] text-[#1E2521] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Back to Sign In</span>
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <form id="auth-form" onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#454A46]">Full name</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                        <UserIcon className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., John Doe"
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DCD8CE] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#3D6B59] focus:ring-1 focus:ring-[#3D6B59]"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#454A46]">Email address</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                      <Mail className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="john@example.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DCD8CE] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#3D6B59] focus:ring-1 focus:ring-[#3D6B59]"
                    />
                  </div>
                </div>

                {!isLogin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#454A46]">Date of birth</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                          <Calendar className="w-4 h-4" />
                        </span>
                        <input
                          type="date"
                          required
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DCD8CE] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#3D6B59] focus:ring-1 focus:ring-[#3D6B59]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#454A46]">Phone (optional)</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                          <Phone className="w-4 h-4" />
                        </span>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1 (555) 000-0000"
                          className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DCD8CE] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#3D6B59] focus:ring-1 focus:ring-[#3D6B59]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-medium text-[#454A46]">Password</label>
                      {isLogin && (
                        <button
                          type="button"
                          onClick={() => {
                            setError("");
                            setForgotPasswordMode(true);
                            setRecoveryEmail(email); // Autofill from main email input if entered
                            setIsOtpStep(false);
                            setRecoverySuccessMessage("");
                          }}
                          className="text-xs text-[#6B6F6C] hover:text-[#1E2521] cursor-pointer focus:outline-none"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DCD8CE] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#3D6B59] focus:ring-1 focus:ring-[#3D6B59]"
                      />
                    </div>
                  </div>

                  {!isLogin && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#454A46]">Confirm password</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#8A8F8B]">
                          <Lock className="w-4 h-4" />
                        </span>
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DCD8CE] rounded-[10px] text-[#1E2521] text-sm focus:outline-none focus:border-[#3D6B59] focus:ring-1 focus:ring-[#3D6B59]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  id="submit-auth-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 mt-2 bg-[#3D6B59] hover:bg-[#315C4A] text-white rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {loading ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>{isLogin ? "Log in" : "Create account"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

              </form>

              <div id="auth-toggle-container" className="flex flex-col gap-3 text-center pt-1">
                <button
                  id="toggle-auth-btn"
                  onClick={() => {
                    setError("");
                    setIsLogin(!isLogin);
                  }}
                  className="text-xs text-[#454A46] hover:text-[#1E2521] font-medium underline underline-offset-2 cursor-pointer"
                >
                  {isLogin 
                    ? "Don't have an account? Create one" 
                    : "Already registered? Log in to your account"}
                </button>

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-[#E5E2D9]"></div>
                  <span className="flex-shrink mx-3 text-xs text-[#8A8F8B]">or enter as family member</span>
                  <div className="flex-grow border-t border-[#E5E2D9]"></div>
                </div>

                <button
                  id="guest-mode-btn"
                  onClick={() => {
                    setError("");
                    setIsFamilyMode(true);
                  }}
                  className="w-full py-2.5 border border-[#DCD8CE] hover:bg-[#F1EFEC] bg-white text-[#1E2521] rounded-[10px] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Continue as family member</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      </div>

      <AboutFounder />
    </div>
  );
}
