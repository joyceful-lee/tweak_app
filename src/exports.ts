import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { native } from "./api";
import type { Dish, Version } from "./types";
export async function saveFile(
  name: string,
  content: string | Blob,
  type = "text/plain",
) {
  const filename = name.replace(/[\\/:*?"<>|]/g, "_");
  if (native) {
    const data =
      typeof content === "string"
        ? content
        : await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(",")[1]);
            reader.onerror = reject;
            reader.readAsDataURL(content);
          });
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data,
      directory: Directory.Cache,
      ...(typeof content === "string" ? { encoding: Encoding.UTF8 } : {}),
    });
    await Share.share({ title: filename, files: [uri] });
  } else {
    const url = URL.createObjectURL(
      typeof content === "string" ? new Blob([content], { type }) : content,
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
export function recipeText(dish: Dish, version: Version) {
  return `${dish.name} · Version ${version.version_number}${dish.best_version === version.id ? " (Best)" : ""}\n${dish.description}\n\nINGREDIENTS\n${version.ingredients.map((s) => `• ${s}`).join("\n")}\n\nDIRECTIONS\n${version.directions.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\nNOTES\n${version.notes}\n\nTAGS\n${version.tags.join(", ")}`;
}
export async function exportPdf(dish: Dish, version: Version) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  const font = await fetch("/assets/Nunito.ttf").then((r) => {
    if (!r.ok) throw new Error("Could not load PDF font.");
    return r.arrayBuffer();
  });
  const encoded = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(new Blob([font]));
  });
  doc.addFileToVFS("Nunito.ttf", encoded);
  doc.addFont("Nunito.ttf", "Nunito", "normal");
  doc.setFont("Nunito");
  doc.setFontSize(12);
  let y = 20;
  for (const line of recipeText(dish, version).split("\n")) {
    for (const wrapped of doc.splitTextToSize(line || " ", 170) as string[]) {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.text(wrapped, 20, y);
      y += 6;
    }
  }
  await saveFile(
    `${dish.name}-v${version.version_number}.pdf`,
    doc.output("blob"),
    "application/pdf",
  );
}
