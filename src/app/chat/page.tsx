import { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { fetchChatData, getCurrentUserProfile } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { BadgeKey } from "@/types/comics";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Real-Time Chat Κοινότητας — Greek Comics Vault",
  description:
    "Ζωντανή συζήτηση συλλεκτών ελληνικών κόμικς σε πραγματικό χρόνο: Γενικό, Disney, Bonelli και Ανταλλαγές.",
};

export default async function ChatPage() {
  const [{ channels, messagesByChannel }, authUser] = await Promise.all([
    fetchChatData(),
    getCurrentUserProfile(),
  ]);

  let topBadge: BadgeKey | null = null;
  if (authUser) {
    const supabase = await createClient();
    const { data: userBadges } = await supabase
      .from("user_badges")
      .select("badge_key")
      .eq("user_id", authUser.id)
      .eq("is_active", true)
      .limit(1);
    topBadge = (userBadges?.[0]?.badge_key as BadgeKey | undefined) ?? null;
  }

  const currentUser = authUser
    ? {
        id: authUser.id,
        username:
          authUser.profile?.username ??
          authUser.email?.split("@")[0] ??
          "Συλλέκτης",
        role: authUser.profile?.role ?? "user",
        topBadge,
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-mono-retro uppercase tracking-widest text-[#1e4e79] font-bold">
          Συζητήσεις &amp; Ανταλλαγές • Supabase Realtime
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917] flex items-center gap-3">
          <MessageSquare className="h-8 w-8 text-[#1e4e79]" />
          <span>Chat Κοινότητας</span>
        </h1>
        <p className="text-sm sm:text-base text-[#5c554b] max-w-2xl">
          Επίλεξε κανάλι (Γενικό, Disney, Bonelli, Ανταλλαγές). Τα νέα μηνύματα
          εμφανίζονται αυτόματα σε πραγματικό χρόνο.
        </p>
      </div>

      <ChatWorkspace
        channels={channels}
        initialMessagesByChannel={messagesByChannel}
        currentUser={currentUser}
      />
    </div>
  );
}
