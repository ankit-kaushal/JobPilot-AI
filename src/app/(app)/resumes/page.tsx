import type { Metadata } from "next";
import { ResumesBoard } from "@/components/resumes/resumes-board";

export const metadata: Metadata = { title: "Resumes" };

export default function ResumesPage() {
  return <ResumesBoard />;
}
