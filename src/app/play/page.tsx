import type { Metadata } from "next";
import { PacketRun } from "@/components/play/PacketRun";

export const metadata: Metadata = {
  title: "Packet Run",
  description: "A small arcade game: steer a data packet through a chip's routing channel and latch it before the clock edge.",
};

export default function PlayPage() {
  return <PacketRun />;
}
