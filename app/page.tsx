"use client";
import AuthPanel from "@/app/components/AuthPanel";
import { supabase } from "@/app/lib/supabaseClient";
import { useSession } from "@/app/lib/useSession";
import dynamic from "next/dynamic";

const WorldMap = dynamic(() => import("./components/WorldMap"), { ssr: false });

export default function Home() {
  const { session, loading } = useSession();

  return (
    <div className="relative h-screen w-screen">
      <div className="absolute top-3 right-3 z-[1000] rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-white backdrop-blur">
        {loading ? (
          <div className="text-sm opacity-80">Loading...</div>
        ) : session ? (
          <div className="flex items-center gap-3">
            <div className="text-sm opacity-90">{session.user.email}</div>
            <button
              className="rounded-lg bg-white px-3 py-1 text-sm font-semibold text-black"
              onClick={async () => {
                await supabase.auth.signOut();
              }}
            >
              Sign out
            </button>
          </div>
        ) : (
          <AuthPanel />
        )}
      </div>
      <WorldMap />
    </div>
  );
}
