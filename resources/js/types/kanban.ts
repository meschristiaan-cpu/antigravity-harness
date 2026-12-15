export interface AuthUser {
    id: number;
    name: string;
    email: string;
}

export interface BoardSummary {
    id: number;
    name: string;
    columns_count: number;
    cards_count: number;
}

export interface CardItem {
    id: number;
    column_id: number;
    title: string;
    description: string | null;
    position: number;
}

export interface ColumnItem {
    id: number;
    board_id: number;
    name: string;
    position: number;
    cards: CardItem[];
}

export interface BoardDetail {
    id: number;
    name: string;
    columns: ColumnItem[];
}

export interface SharedPageProps {
    [key: string]: unknown;
    name: string;
    status: string | null;
    auth: {
        user: AuthUser | null;
    };
}
