export type SearchItem = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  meta: string;
};

export type SearchGroups = {
  skills: SearchItem[];
  guides: SearchItem[];
  materials: SearchItem[];
  articles: SearchItem[];
  total: number;
};
