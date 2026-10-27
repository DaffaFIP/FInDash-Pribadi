import { useState, useEffect } from "react";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";

import { auth } from "../firebase";
import ChangePassModal from "./ChangePassModal";
import SuccessModal from "./SuccessModal";
import DataExportImport from "./DataExportImport";
import MasterCategory from "./MasterCategory";
import Spinner from "../components/Spinner";

// ...existing code...

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isChangePwOpen, setIsChangePwOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const getLoginErrorMessage = (code) => ({
    "auth/invalid-credential": "Email atau password salah.",
    "auth/invalid-email": "Format email tidak valid.",
    "auth/user-disabled": "Akun ini telah dinonaktifkan.",
    "auth/user-not-found": "Email belum terdaftar.",
    "auth/wrong-password": "Email atau password salah.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
  }[code] || "Login gagal. Periksa kembali data Anda.");

  // CEK USER LOGIN
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  // LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();

    setIsLoading(true);
    setMessage("");

    try {
      await signInWithEmailAndPassword(auth, email, password);
      setSuccessMsg("Login successful!");
      setShowSuccess(true);
    } catch (error) {
      setMessage(getLoginErrorMessage(error.code));
    } finally {
      setIsLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    setIsLoading(true);
    setMessage("");
    await signOut(auth);
    setIsLoading(false);
    setSuccessMsg("Logout successful!");
    setShowSuccess(true);
  };



  return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-900 p-3 pb-24 sm:p-6 md:pb-6">
      <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col lg:flex-row gap-6">
      <div className="w-full rounded-2xl bg-white dark:bg-slate-800 p-6 shadow">
        <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-6">
          Firebase Login
        </h1>

        {user ? (
          <div>
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold">
                {user.email?.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Welcome back,</p>
                <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              disabled={isLoading}
              className="w-full py-3 px-4 text-white bg-red-600 hover:bg-red-700 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow"
            >
              {isLoading ? (
                <span className="flex items-center justify-center">
                  <Spinner size={16} className="-ml-1 mr-2" />
                  Logout...
                </span>
              ) : (
                "Logout"
              )}
            </button>

            <button
              onClick={() => setIsChangePwOpen(true)}
              className="mt-2 w-full text-center text-xs text-slate-400 dark:text-slate-500 hover:text-indigo-500 transition"
            >
              Change Password
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin}>
            <div className="mb-4">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="Enter email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border dark:border-slate-600 p-3 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none dark:bg-slate-700 dark:text-slate-200"
              />
            </div>

            <div className="mb-4">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-lg border dark:border-slate-600 p-3 pr-12 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none dark:bg-slate-700 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-indigo-500 dark:text-slate-400 dark:hover:text-indigo-400 transition"
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow"
            >
              {isLoading ? (
                <span className="flex items-center justify-center">
                  <Spinner size={16} className="-ml-1 mr-2" />
                  Login...
                </span>
              ) : (
                "Login"
              )}
            </button>
          </form>
        )}

        {message && (
          <div
            className={`mt-4 p-3 rounded-lg text-center font-medium ${
              message.includes("successful")
                ? "bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-300"
                : "bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-300"
            }`}
          >
            {message}
          </div>
        )}
      </div>

      {user && (
        <DataExportImport
          user={user}
          onSuccess={(msg) => { setSuccessMsg(msg); setShowSuccess(true); }}
          onError={(msg) => setMessage(msg)}
        />
      )}
      </div>

      {user && (
        <MasterCategory
          onSuccess={(msg) => { setSuccessMsg(msg); setShowSuccess(true); }}
        />
      )}

      <ChangePassModal
        isOpen={isChangePwOpen}
        onClose={() => setIsChangePwOpen(false)}
        user={auth.currentUser}
        onSuccess={(msg) => {
          setSuccessMsg(msg);
          setShowSuccess(true);
          setIsChangePwOpen(false);
        }}
      />

      <SuccessModal
        isOpen={showSuccess}
        onClose={() => setShowSuccess(false)}
        message={successMsg}
      />
    </div>
    </div>
  );
}
