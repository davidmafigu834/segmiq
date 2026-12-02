import { notFound } from "next/navigation";
import { CloudUiStudio } from "./CloudUiStudio";

export default function CloudUiPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CloudUiStudio />;
}
