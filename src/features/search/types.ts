export type SearchItem = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  meta: string;
};

export type SearchGroups = {
  guides: SearchItem[];
  articles: SearchItem[];
  total: number;
};
