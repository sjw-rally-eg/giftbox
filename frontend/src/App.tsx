import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr, formatUSDC } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "sendGift", type: "function", stateMutability: "payable", inputs: [{ name: "to", type: "address" }, { name: "message", type: "string" }, { name: "occasion", type: "string" }, { name: "unlockAt", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "claim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "peekGift", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "uint256" }, { name: "occasion", type: "string" }, { name: "unlockAt", type: "uint256" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }] },
  { name: "getGift", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "uint256" }, { name: "message", type: "string" }, { name: "occasion", type: "string" }, { name: "unlockAt", type: "uint256" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }] },
  { name: "getSentIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "getReceivedIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#c084fc";
const OCCASIONS = ["Birthday 🎂", "Anniversary 💝", "Congrats 🎉", "Holiday 🎄", "Just Because 💜", "Thank You 🙏"];
const UNLOCK_OPTIONS = [{ label: "Now", hours: 0 }, { label: "1 day", hours: 24 }, { label: "1 week", hours: 168 }, { label: "1 month", hours: 720 }];

function GiftCard({ id, address, onRefetch }: { id: bigint; address: string; onRefetch: () => void }) {
  const { data: gift } = useReadContract({ address: ADDR, abi: ABI, functionName: "getGift", args: [id] });
  const { writeContract, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) onRefetch(); }, [isSuccess]);
  if (!gift) return null;
  const [from, to, amount, message, occasion, unlockAt, claimed] = gift as any;
  const isRecipient = to.toLowerCase() === address.toLowerCase();
  const canClaim = isRecipient && !claimed && Date.now() / 1000 >= Number(unlockAt);
  const isLocked = Date.now() / 1000 < Number(unlockAt);
  return (
    <div style={{ background: "#1e293b", borderRadius: 12, padding: "16px 18px", marginBottom: 12, border: `1px solid ${ACCENT}33` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: ACCENT }}>{occasion}</div>
          <div style={{ fontSize: 12, color: "#64748b" }}>{isRecipient ? `From ${shortAddr(from)}` : `To ${shortAddr(to)}`}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#4ade80" }}>{formatUSDC(amount)} USDC</div>
          {claimed ? <div style={{ fontSize: 11, color: "#64748b" }}>✅ Claimed</div> : isLocked ? <div style={{ fontSize: 11, color: "#f97316" }}>🔒 Locked</div> : <div style={{ fontSize: 11, color: "#4ade80" }}>Unlocked!</div>}
        </div>
      </div>
      <div style={{ fontSize: 13, color: "#94a3b8", fontStyle: "italic", marginBottom: 10 }}>"{message}"</div>
      <div style={{ fontSize: 11, color: "#475569", marginBottom: 10 }}>
        {isLocked ? `Unlocks ${formatDistanceToNow(Number(unlockAt))} from now` : `Sent ${formatDistanceToNow(Number(unlockAt))}`}
      </div>
      {canClaim && (
        <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "claim", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "8px 20px", background: ACCENT, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
          {isPending ? "Claiming..." : "🎁 Claim Gift"}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"received" | "sent" | "send">("received");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [occasion, setOccasion] = useState("Birthday 🎂");
  const [amount, setAmount] = useState("0.01");
  const [unlockHours, setUnlockHours] = useState(0);
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: totalData } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { data: sentIds, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getSentIds", query: { enabled: !!address } });
  const { data: receivedIds } = useReadContract({ address: ADDR, abi: ABI, functionName: "getReceivedIds", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); setTo(""); setMessage(""); setTxHash(undefined); setTab("received"); } }, [isSuccess]);

  function doSend() {
    const unlockAt = BigInt(Math.floor(Date.now() / 1000) + unlockHours * 3600);
    writeContract({ address: ADDR, abi: ABI, functionName: "sendGift", args: [to as `0x${string}`, message, occasion, unlockAt], value: parseEther(amount) }, { onSuccess: h => setTxHash(h) });
  }

  const sent = (sentIds as bigint[]) ?? [];
  const received = (receivedIds as bigint[]) ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>🎁 GiftBox</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{totalData?.toString() ?? "0"} gifts wrapped</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["received", "sent", "send"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: "#fff", fontWeight: 600, fontSize: 13, textTransform: "capitalize" }}>
              {t === "received" ? "🎁 Inbox" : t === "sent" ? "📤 Sent" : "Send Gift"}
            </button>
          ))}
        </div>

        {tab === "received" && (
          <div>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet to see your gifts</div>
              : received.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No gifts received yet 🎁</div>
              : received.map(id => <GiftCard key={id.toString()} id={id} address={address} onRefetch={refetch} />)}
          </div>
        )}

        {tab === "sent" && (
          <div>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet</div>
              : sent.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>You haven't sent any gifts yet</div>
              : sent.map(id => <GiftCard key={id.toString()} id={id} address={address} onRefetch={refetch} />)}
          </div>
        )}

        {tab === "send" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet to send gifts</div> : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Recipient address</div>
                  <input value={to} onChange={e => setTo(e.target.value)} placeholder="0x..." style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Occasion</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {OCCASIONS.map(o => (
                      <button key={o} onClick={() => setOccasion(o)} style={{ padding: "5px 10px", borderRadius: 16, border: "none", background: occasion === o ? ACCENT : "#334155", color: "#fff", cursor: "pointer", fontSize: 11, fontWeight: occasion === o ? 700 : 400 }}>{o}</button>
                    ))}
                  </div>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Personal message</div>
                  <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Write something heartfelt..." rows={3} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Amount (USDC)</div>
                    <input value={amount} onChange={e => setAmount(e.target.value)} type="number" step="0.001" min="0.0001" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Unlock</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {UNLOCK_OPTIONS.map(opt => (
                        <button key={opt.label} onClick={() => setUnlockHours(opt.hours)} style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid", borderColor: unlockHours === opt.hours ? ACCENT : "#334155", background: unlockHours === opt.hours ? ACCENT + "22" : "transparent", color: unlockHours === opt.hours ? ACCENT : "#64748b", cursor: "pointer", fontSize: 11, textAlign: "left" }}>{opt.label}</button>
                      ))}
                    </div>
                  </div>
                </div>
                <button onClick={doSend} disabled={!to || !message || !amount || isPending} style={{ width: "100%", padding: 12, background: to && message && amount ? ACCENT : "#334155", color: "#fff", border: "none", borderRadius: 8, cursor: to && message && amount ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Sending..." : isSuccess ? "✅ Sent!" : `🎁 Send ${amount || "0"} USDC Gift`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
