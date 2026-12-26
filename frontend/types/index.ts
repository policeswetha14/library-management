export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface Book {
  id: string;
  isbn: string | null;
  title: string;
  author: string;
  publisher: string | null;
  category: string | null;
  publication_year: number | null;
  total_copies: number;
  available_copies: number;
  shelf_location: string | null;
  description: string | null;
}

export interface Member {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  membership_type: string;
  registered_at: string;
  is_active: boolean;
}

export interface Issue {
  id: string;
  book_id: string;
  member_id: string;
  issue_date: string;
  due_date: string;
  returned_at: string | null;
  status: "active" | "returned";
}

export interface Fine {
  id: string;
  issue_id: string;
  overdue_days: number;
  amount: number;
  paid_amount: number;
  created_at: string;
}

export interface DashboardStats {
  total_books: number;
  available_books: number;
  total_titles: number;
  total_members: number;
  currently_issued: number;
  overdue_books: number;
  outstanding_fines: number;
}
