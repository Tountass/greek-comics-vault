"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  Hash,
  Loader2,
  LogIn,
  Radio,
  Send,
} from "lucide-react";
import {
  BadgeKey,
  ChatChannelRecord,
  ChatMessageRecord,
} from "@/types/comics";
import { BadgePill } from "@/components/BadgePill";
import { createClient } from "@/lib/supabase/client";
import { sanitizeText } from "@/lib/sanitize";

const COOLDOWN_SECONDS = 3;

interface ChatWorkspaceProps {
  channels: ChatChannelRecord[];
  initialMessagesByChannel: Record<string, ChatMessageRecord[]>;
  currentUser: {
    id: string;
    username: string;
    role: string;
    topBadge: BadgeKey | null;
  } | null;
}

export function ChatWorkspace({
  channels,
  initialMessagesByChannel,
  currentUser,
}: ChatWorkspaceProps) {
  const [messagesByChannel, setMessagesByChannel] = useState(
    initialMessagesByChannel
  );
  const [activeChannelId, setActiveChannelId] = useState<string>(
    channels[0]?.id ?? ""
  );
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "live" | "offline"
  >("connecting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Message report UI state
  const [reportingMsgId, setReportingMsgId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("Spam / προσβλητικό περιεχόμενο");
  const [reportingBusy, setReportingBusy] = useState(false);
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const profileCacheRef = useRef<
    Map<string, { username: string; role: string; badge: BadgeKey | null }>
  >(new Map());

  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ?? channels[0];

  const activeMessages = activeChannel
    ? messagesByChannel[activeChannel.id] ?? []
    : [];

  // Cooldown countdown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Auto-scroll to newest message on channel change or new message arrival
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChannelId, activeMessages.length]);

  // Supabase Realtime postgres_changes subscription on public.chat_messages
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("public:chat_messages_live")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
        },
        async (payload) => {
          const row = payload.new as {
            id: string;
            channel_id: string;
            user_id: string;
            content: string;
            created_at: string;
          };

          let author = profileCacheRef.current.get(row.user_id);
          if (!author) {
            const [{ data: prof }, { data: badges }] = await Promise.all([
              supabase
                .from("profiles")
                .select("username, role")
                .eq("id", row.user_id)
                .maybeSingle(),
              supabase
                .from("user_badges")
                .select("badge_key")
                .eq("user_id", row.user_id)
                .eq("is_active", true)
                .limit(1),
            ]);

            author = {
              username: prof?.username ?? "Συλλέκτης",
              role: prof?.role ?? "user",
              badge: (badges?.[0]?.badge_key as BadgeKey | undefined) ?? null,
            };
            profileCacheRef.current.set(row.user_id, author);
          }

          const incoming: ChatMessageRecord = {
            id: row.id,
            channel_id: row.channel_id,
            user_id: row.user_id,
            content: row.content,
            created_at: row.created_at,
            authorUsername: author.username,
            authorRole: author.role,
            authorBadge: author.badge,
          };

          setMessagesByChannel((prev) => {
            const existing = prev[row.channel_id] ?? [];
            if (existing.some((m) => m.id === incoming.id)) {
              return prev;
            }
            return {
              ...prev,
              [row.channel_id]: [...existing, incoming],
            };
          });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("live");
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setRealtimeStatus("offline");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeText(draft, 2000);
    if (!cleaned || !activeChannel || !currentUser || cooldown > 0) return;

    setErrorMsg(null);
    setSending(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({
          channel_id: activeChannel.id,
          user_id: currentUser.id,
          content: cleaned,
        })
        .select("id, channel_id, user_id, content, created_at")
        .single();

      if (error) throw error;

      const created: ChatMessageRecord = {
        id: data.id,
        channel_id: data.channel_id,
        user_id: data.user_id,
        content: data.content,
        created_at: data.created_at,
        authorUsername: currentUser.username,
        authorRole: currentUser.role,
        authorBadge: currentUser.topBadge,
      };

      setMessagesByChannel((prev) => {
        const list = prev[activeChannel.id] ?? [];
        if (list.some((m) => m.id === created.id)) return prev;
        return {
          ...prev,
          [activeChannel.id]: [...list, created],
        };
      });

      setDraft("");
      setCooldown(COOLDOWN_SECONDS);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η αποστολή του μηνύματος."
      );
    } finally {
      setSending(false);
    }
  };

  const handleReportMessage = async (messageId: string) => {
    if (!currentUser) return;
    const cleanReason = sanitizeText(reportReason, 300);
    if (cleanReason.length < 3) return;

    setReportingBusy(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("chat_message_reports").insert({
        message_id: messageId,
        reporter_id: currentUser.id,
        reason: cleanReason,
      });

      if (error && error.code !== "23505") {
        throw error;
      }

      setReportedIds((prev) => new Set(prev).add(messageId));
      setReportingMsgId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η αναφορά του μηνύματος."
      );
    } finally {
      setReportingBusy(false);
    }
  };

  if (!activeChannel) {
    return (
      <div className="retro-panel rounded-xl p-8 text-center text-sm text-[#5c554b]">
        Δεν βρέθηκαν κανάλια συζήτησης στη βάση δεδομένων.
      </div>
    );
  }

  return (
    <div className="retro-card rounded-xl overflow-hidden bg-[#fffdf8] grid grid-cols-1 md:grid-cols-12 min-h-[560px]">
      {/* Left Sidebar: Channels List */}
      <aside className="md:col-span-4 lg:col-span-3 border-b-2 md:border-b-0 md:border-r-2 border-[#26221d] bg-[#f4ecdc] p-4 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between px-2">
            <p className="text-[11px] font-mono-retro font-extrabold uppercase tracking-widest text-[#5c554b]">
              Κανάλια
            </p>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                realtimeStatus === "live"
                  ? "bg-[#e3f2ea] text-[#1e5c3e] border-[#96cca9]"
                  : "bg-[#faf6ee] text-[#5c554b] border-[#d7cbb8]"
              }`}
            >
              <Radio
                className={`h-2.5 w-2.5 ${
                  realtimeStatus === "live" ? "animate-pulse" : ""
                }`}
              />
              <span>
                {realtimeStatus === "live" ? "Live" : "Σύνδεση..."}
              </span>
            </span>
          </div>

          <nav className="space-y-1.5">
            {channels.map((channel) => {
              const isSelected = channel.id === activeChannel.id;
              const count = (messagesByChannel[channel.id] ?? []).length;
              return (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => {
                    setActiveChannelId(channel.id);
                    setErrorMsg(null);
                    setReportingMsgId(null);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-left text-sm font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#26221d] text-[#faf6ee] shadow-[2px_2px_0px_#c83e2b]"
                      : "text-[#3a352e] hover:bg-[#e8dcc6]"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Hash
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? "text-[#d99b26]" : "text-[#7c7366]"
                      }`}
                    />
                    <span className="truncate">{channel.name}</span>
                  </span>
                  <span
                    className={`font-mono-retro text-[11px] px-1.5 py-0.5 rounded ${
                      isSelected
                        ? "bg-[#fffdf8]/15 text-[#faf6ee]"
                        : "bg-[#fffdf8] text-[#5c554b]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-lg border border-[#d7cbb8] bg-[#fffdf8] p-3 text-xs text-[#5c554b] space-y-1">
          <p className="font-bold text-[#1b1917]">Κανόνες Κοινότητας</p>
          <p>
            • Σεβόμαστε όλους τους συλλέκτες.
            <br />• Όριο αποστολής: 1 μήνυμα ανά 3 δευτερόλεπτα.
          </p>
        </div>
      </aside>

      {/* Right Main Area: Active Channel */}
      <div className="md:col-span-8 lg:col-span-9 flex flex-col justify-between bg-[#fffdf8]">
        {/* Channel Header */}
        <div className="px-5 py-4 border-b border-[#e5dac6] bg-[#faf6ee] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-1.5">
              <Hash className="h-4 w-4 text-[#c83e2b]" />
              <span>{activeChannel.name}</span>
            </h2>
            <p className="text-xs text-[#5c554b] mt-0.5">
              {activeChannel.description}
            </p>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[420px]">
          {activeMessages.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#5c554b]">
              Δεν υπάρχουν ακόμα μηνύματα στο{" "}
              <strong>#{activeChannel.name}</strong>. Ξεκίνησε πρώτος τη
              συζήτηση!
            </div>
          ) : (
            activeMessages.map((msg) => {
              const isOwn = currentUser?.id === msg.user_id;
              const isReported = reportedIds.has(msg.id);
              const formattedTime = new Date(msg.created_at).toLocaleString(
                "el-GR",
                {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );

              return (
                <div
                  key={msg.id}
                  className={`rounded-lg border p-3.5 space-y-1.5 ${
                    isOwn
                      ? "bg-[#f3f7fb] border-[#9bb8d3]"
                      : "bg-[#faf6ee] border-[#e5dac6]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/collector/${encodeURIComponent(
                          msg.authorUsername
                        )}`}
                        className="text-sm font-extrabold text-[#1b1917] hover:text-[#c83e2b] transition-colors"
                      >
                        {msg.authorUsername}
                      </Link>
                      {msg.authorRole === "admin" && (
                        <span className="font-mono-retro text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#c83e2b] text-[#fffdf8]">
                          Admin
                        </span>
                      )}
                      {msg.authorBadge && (
                        <BadgePill badgeKey={msg.authorBadge} compact />
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-retro text-[11px] text-[#7c7366]">
                        {formattedTime}
                      </span>
                      {currentUser && !isOwn && (
                        isReported ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2a6f4e]">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Αναφέρθηκε</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            title="Αναφορά μηνύματος"
                            onClick={() =>
                              setReportingMsgId(
                                reportingMsgId === msg.id ? null : msg.id
                              )
                            }
                            className="text-[#8a8073] hover:text-[#c83e2b] transition-colors cursor-pointer"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#3a352e] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.content}
                  </p>

                  {reportingMsgId === msg.id && (
                    <div className="pt-2 mt-1 border-t border-[#dfd4c0] flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        maxLength={300}
                        placeholder="Λόγος αναφοράς..."
                        className="flex-1 min-w-[180px] rounded border border-[#26221d] bg-[#fffdf8] px-2.5 py-1 text-xs text-[#1b1917]"
                      />
                      <button
                        type="button"
                        onClick={() => setReportingMsgId(null)}
                        className="text-xs font-bold text-[#5c554b] px-2 py-1 cursor-pointer"
                      >
                        Ακύρωση
                      </button>
                      <button
                        type="button"
                        disabled={reportingBusy}
                        onClick={() => void handleReportMessage(msg.id)}
                        className="inline-flex items-center gap-1 rounded bg-[#c83e2b] text-[#fffdf8] text-xs font-bold px-3 py-1 cursor-pointer disabled:opacity-50"
                      >
                        {reportingBusy && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        <span>Αναφορά</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer or Read-Only Login Prompt */}
        <div className="p-4 border-t border-[#e5dac6] bg-[#faf6ee] space-y-2">
          {errorMsg && (
            <div className="rounded border border-[#db8d84] bg-[#f8deda] px-3 py-2 text-xs text-[#9e2216] flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {currentUser ? (
            <form onSubmit={handleSend} className="flex items-center gap-2.5">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
                placeholder={`Γράψε μήνυμα στο #${activeChannel.name}...`}
                className="flex-1 rounded-md border-2 border-[#26221d] bg-[#fffdf8] px-3.5 py-2.5 text-sm text-[#1b1917] placeholder:text-[#7c7366] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
              />
              <button
                type="submit"
                disabled={sending || cooldown > 0 || !draft.trim()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#c83e2b] hover:bg-[#b13322] disabled:opacity-55 text-[#fffdf8] font-bold text-sm px-4 py-2.5 border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : cooldown > 0 ? (
                  <>
                    <Clock className="h-4 w-4" />
                    <span className="font-mono-retro">{cooldown}δ</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Αποστολή</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-[#4d463e]">
              <span>
                Προβολή μόνο ανάγνωσης. Συνδέσου για να στείλεις μηνύματα σε
                πραγματικό χρόνο.
              </span>
              <Link
                href="/login?next=/chat"
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#d99b26] hover:bg-[#c98d1d] text-[#1b1917] font-bold text-xs px-3.5 py-2 border-2 border-[#26221d]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Σύνδεση για συμμετοχή</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
