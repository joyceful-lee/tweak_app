import { materialIconPaths } from "../material-icon-paths";
import type { MaterialIconName } from "../recipe-icon";
export function MaterialIcon({ name }: { name: MaterialIconName }) {
  return (
    <svg
      className="material-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 -960 960 960"
      width="1em"
      height="1em"
      fill="currentColor"
      data-icon={name}
    >
      {materialIconPaths[name].map((d, index) => (
        <path key={index} d={d} />
      ))}
    </svg>
  );
}
