"use client";

import dynamic from "next/dynamic";

const PettingApp = dynamic(() => import("@/components/pet/PettingApp"), {
  ssr: false,
  loading: () => <main style={{ minHeight: "100dvh", background: "#f5efe3" }} />,
});

export default function Page() {
  return <PettingApp />;
}
