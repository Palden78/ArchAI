"use client";

import { ApiError } from "@/helpers/unifiedAPI";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoginCredentials } from "@/types/global";
import { useEffect } from "react";

import { apiService } from "@/helpers/apiService";
import { hashPassword } from "@/helpers/passwordHash";



export default function SignInPage() {

  //state to prevent duplicate form submission, acting as a lock
  const [submittingForm, setSubmittingForm] = useState(false);

  //State to store the error message
  const [errMsg, setErrMsg] = useState("");

  const router = useRouter();

  // Check if user is already logged in when component mounts
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      // If there's a token, redirect to dashboard
      router.push("/workspace");
    }
  }, [router]);
  
  const title = ()=>(
          <div className="text-center"> 
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome To the APSAP RAG Chatbot  !
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Please sign in to continue
            </p>
          </div>
  )

  const renderBGImg = ()=>(
        <div
          className="absolute inset-0 bg-cover bg-center z-0"
          style={{ backgroundImage: "url('/APSAP.png')" }}
        />
  )

  const renderSignInForm = () => (
          <form className="space-y-6" onSubmit={submitLoginForm}>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  disabled={submittingForm}
                  className="mt-1 block w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                  placeholder="Enter your username"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  disabled={submittingForm}
                  className="mt-1 block w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                  placeholder="Enter your password"
                />
              </div>
            </div>

            {errMsg && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100">
                {errMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingForm}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary/50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingForm ? "Signing in..." : "Sign in"}
            </button>
          </form>
  )

  const registerAccountLink = ()=>(
          <div className="text-center pt-2">
            <Link
              href="/register"
              className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              Don't have an account? Sign up
            </Link>
          </div>  
  )

  const footer = ()=>(
        <div className="mt-6 text-center text-xs text-gray-500">
          <p>© 2026 APSAP. </p>
        </div>
  )

  const validateCredentials = (username: string, password:string) =>{
    if (!username || !password) {
        setErrMsg("Username and password are required");
        return false;
    }else{
      return true;
    }
  }
  //Event handler to handle login form submission
  const submitLoginForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrMsg("");
    setSubmittingForm(true);

    try {
      const formData = new FormData(e.currentTarget);

      const username = formData.get("username") as string;
      const password = formData.get("password") as string;

      const hashedPassword = await hashPassword(password);

      // Validate credentials
      const isValid = validateCredentials(username, password);
      if (!isValid) return;
      

      const data = await apiService.auth.login({
        username,
        password: hashedPassword  
      })


      localStorage.setItem("token", data.access_token);
      router.push("/landing");
    } catch (err) {
      const errorMessage = err instanceof ApiError ? err.message : "Login failed";
      setErrMsg(errorMessage);
    } finally {
      setSubmittingForm(false);
    }
  };

  


  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
        {renderBGImg()}
        {/* Dim overlay */}
        <div className="absolute inset-0 bg-black opacity-50 z-0" />

      
      <div className="w-full max-w-md relative">
        <div className="bg-white rounded-2xl shadow-xl p-8 space-y-6 border border-gray-100">
          {title()}

          {/* Sign in Form - Structure preserved */}
          {renderSignInForm()}

          {registerAccountLink()}
        
        </div>
        
        {footer()}
      </div>
    </main>
  );
}
