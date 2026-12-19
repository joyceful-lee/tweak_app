export interface User {
  id: string;
  email: string;
  emailVerified: boolean;
}
export interface Version {
  photo_positions?: PhotoPositions;
  id: string;
  dish_id: string;
  version_number: number;
  ingredients: string[];
  directions: string[];
  notes: string;
  tags: string[];
  status: string;
  photo_paths: string[];
  created_at: string;
}
export interface Dish {
  id: string;
  name: string;
  description: string;
  status: string;
  best_version: string | null;
  best: Version | null;
  created_at: string;
  dish_versions?: Version[];
}
export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  created_at: string;
}
export interface Account {
  email: string;
  emailVerified: boolean;
  restoreAvailable: boolean;
  restored: boolean;
}
export interface RecipeBody {
  photo_positions?: PhotoPositions;
  name?: string;
  description?: string;
  status?: string;
  ingredients: string[];
  directions: string[];
  notes: string;
  tags: string[];
  photo_paths: string[];
  base_version_id?: string;
}
export interface PhotoPosition {
  x: number;
  y: number;
}
export type PhotoPositions = Record<string, PhotoPosition>;
export const statusNames: Record<string, string> = {
  in_testing: "In testing",
  finalized: "Finalized",
  abandoned: "Abandoned",
  finished: "Finished",
  in_progress: "In progress",
};
