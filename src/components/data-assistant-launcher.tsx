"use client";

import dynamic from "next/dynamic";
import { BotMessageSquare } from "lucide-react";
import { useState } from "react";

function Launcher({ loading = false, onClick }: { loading?: boolean; onClick?: () => void }) {
  return <div className="data-assistant"><button className="assistant-launcher" type="button" onClick={onClick} aria-expanded={false} aria-busy={loading}><BotMessageSquare size={20} /><span>{loading ? "Opening…" : "Ask the data"}</span></button></div>;
}

const DataAssistant = dynamic(() => import("@/components/data-assistant").then((module) => module.DataAssistant), { ssr: false, loading: () => <Launcher loading /> });

/** The chat code is large, so it is downloaded only when a visitor asks for it. */
export function DataAssistantLauncher() {
  const [started, setStarted] = useState(false);
  return started ? <DataAssistant /> : <Launcher onClick={() => setStarted(true)} />;
}
