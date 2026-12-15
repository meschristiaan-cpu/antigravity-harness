use std::collections::HashMap;

use laravel::db;
use laravel::model::{ModelList, create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Board, BoardPolicy, Card, Column, User};

#[derive(Debug, Clone, Serialize)]
pub struct BoardSummaryDto {
    pub id: u64,
    pub name: String,
    pub columns_count: u64,
    pub cards_count: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct BoardViewDto {
    pub id: u64,
    pub name: String,
    pub columns: Vec<ColumnViewDto>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ColumnViewDto {
    pub id: u64,
    pub board_id: u64,
    pub name: String,
    pub position: i64,
    pub cards: Vec<CardViewDto>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CardViewDto {
    pub id: u64,
    pub column_id: u64,
    pub title: String,
    pub description: Option<String>,
    pub position: i64,
}

pub async fn find_owned_board(user: &User, board_id: u64) -> laravel::Result<Board> {
    let Some(board) = Board::find(board_id).await? else {
        laravel::abort!(404);
    };

    if !BoardPolicy::manage(user, &board) {
        laravel::abort!(404);
    }

    Ok(board)
}

pub async fn find_owned_column(user: &User, column_id: u64) -> laravel::Result<(Board, Column)> {
    let Some(column) = Column::find(column_id).await? else {
        laravel::abort!(404);
    };

    let board = find_owned_board(user, column.board_id).await?;

    Ok((board, column))
}

pub async fn find_owned_card(user: &User, card_id: u64) -> laravel::Result<(Board, Column, Card)> {
    let Some(card) = Card::find(card_id).await? else {
        laravel::abort!(404);
    };

    let (board, column) = find_owned_column(user, card.column_id).await?;

    Ok((board, column, card))
}

pub async fn list_user_boards(user: &User) -> laravel::Result<Vec<BoardSummaryDto>> {
    let boards = Board::query()
        .filter(Board::user_id.eq(user.id))
        .order_by(Board::id.asc())
        .get()
        .await?;

    if boards.is_empty() {
        return Ok(Vec::new());
    }

    let columns = Column::query()
        .filter(Column::board_id.is_in(boards.keys()))
        .with_count(Column::cards)
        .get()
        .await?;

    let mut counts: HashMap<u64, (u64, u64)> = HashMap::new();
    for column in columns {
        let entry = counts.entry(column.board_id).or_insert((0, 0));
        entry.0 += 1;
        entry.1 += column.cards.count();
    }

    Ok(boards
        .into_iter()
        .map(|board| {
            let (columns_count, cards_count) = counts.get(&board.id).copied().unwrap_or((0, 0));

            BoardSummaryDto {
                id: board.id,
                name: board.name,
                columns_count,
                cards_count,
            }
        })
        .collect())
}

pub async fn load_board_view(user: &User, board: Board) -> laravel::Result<(BoardViewDto, Vec<BoardSummaryDto>)> {
    if !BoardPolicy::manage(user, &board) {
        laravel::abort!(404);
    }

    let columns = Column::query()
        .filter(Column::board_id.eq(board.id))
        .order_by(Column::position.asc())
        .order_by(Column::id.asc())
        .get()
        .await?;

    let mut cards_by_column: HashMap<u64, Vec<CardViewDto>> = HashMap::new();
    if !columns.is_empty() {
        let cards = Card::query()
            .filter(Card::column_id.is_in(columns.keys()))
            .order_by(Card::position.asc())
            .order_by(Card::id.asc())
            .get()
            .await?;

        for card in cards {
            cards_by_column.entry(card.column_id).or_default().push(CardViewDto {
                id: card.id,
                column_id: card.column_id,
                title: card.title,
                description: card.description,
                position: card.position,
            });
        }
    }

    let column_dtos = columns
        .into_iter()
        .map(|column| {
            let cards = cards_by_column.remove(&column.id).unwrap_or_default();

            ColumnViewDto {
                id: column.id,
                board_id: column.board_id,
                name: column.name,
                position: column.position,
                cards,
            }
        })
        .collect();

    let boards = list_user_boards(user).await?;

    Ok((
        BoardViewDto {
            id: board.id,
            name: board.name,
            columns: column_dtos,
        },
        boards,
    ))
}

pub async fn create_board_with_defaults(user: &User, name: &str) -> laravel::Result<Board> {
    let name = name.trim();

    db::transaction(async |_| {
        let board = create!(Board { user, name }).await?;

        create!([
            Column {
                board: &board,
                name: "To Do",
                position: 0_i64,
            },
            Column {
                board: &board,
                name: "In Progress",
                position: 1_i64,
            },
            Column {
                board: &board,
                name: "Done",
                position: 2_i64,
            },
        ])
        .await?;

        Ok(board)
    })
    .await
}

pub async fn rename_board(mut board: Board, name: &str) -> laravel::Result<Board> {
    let name = name.trim();
    update!(board { name }).await?;

    Ok(board)
}

pub async fn delete_board(board: Board) -> laravel::Result<()> {
    db::transaction(async |_| {
        let column_ids = Column::query()
            .filter(Column::board_id.eq(board.id))
            .pluck(Column::id)
            .await?;

        if !column_ids.is_empty() {
            Card::query()
                .filter(Card::column_id.is_in(&column_ids))
                .delete()
                .await?;
            Column::query().filter(Column::board_id.eq(board.id)).delete().await?;
        }

        board.delete().await?;

        Ok(())
    })
    .await
}

pub async fn create_column(board: &Board, name: &str) -> laravel::Result<Column> {
    let name = name.trim();

    db::transaction(async |_| {
        let count = Column::query().filter(Column::board_id.eq(board.id)).count().await?;

        let position = i64::try_from(count)?;
        create!(Column { board, name, position }).await
    })
    .await
}

pub async fn rename_column(mut column: Column, name: &str) -> laravel::Result<Column> {
    let name = name.trim();
    update!(column { name }).await?;

    Ok(column)
}

pub async fn delete_column(column: Column) -> laravel::Result<()> {
    let board_id = column.board_id;
    let column_id = column.id;

    db::transaction(async |_| {
        Card::query().filter(Card::column_id.eq(column_id)).delete().await?;

        column.delete().await?;

        let remaining = Column::query()
            .filter(Column::board_id.eq(board_id))
            .order_by(Column::position.asc())
            .order_by(Column::id.asc())
            .get()
            .await?;

        for (idx, mut sibling) in remaining.into_iter().enumerate() {
            let next_pos = i64::try_from(idx)?;
            if sibling.position != next_pos {
                update!(sibling { position: next_pos }).await?;
            }
        }

        Ok(())
    })
    .await
}

pub async fn create_card(column: &Column, title: &str, description: Option<&str>) -> laravel::Result<Card> {
    let title = title.trim();
    let description = normalize_description(description);

    db::transaction(async |_| {
        let count = Card::query().filter(Card::column_id.eq(column.id)).count().await?;

        let position = i64::try_from(count)?;
        create!(Card {
            column,
            title,
            description,
            position,
        })
        .await
    })
    .await
}

pub async fn update_card(mut card: Card, title: &str, description: Option<&str>) -> laravel::Result<Card> {
    let title = title.trim();
    let description = normalize_description(description);

    update!(card { title, description }).await?;

    Ok(card)
}

pub async fn delete_card(card: Card) -> laravel::Result<()> {
    let column_id = card.column_id;

    db::transaction(async |_| {
        card.delete().await?;

        let remaining = Card::query()
            .filter(Card::column_id.eq(column_id))
            .order_by(Card::position.asc())
            .order_by(Card::id.asc())
            .get()
            .await?;

        compact_column_cards(remaining, None).await?;

        Ok(())
    })
    .await
}

pub async fn move_card(
    user: &User,
    source_board: &Board,
    source_column: &Column,
    card: Card,
    target_column_id: u64,
    target_position: i64,
) -> laravel::Result<Card> {
    if !BoardPolicy::manage(user, source_board)
        || source_column.board_id != source_board.id
        || card.column_id != source_column.id
    {
        laravel::abort!(404);
    }

    let Some(target_column) = Column::find(target_column_id).await? else {
        laravel::abort!(404);
    };
    let Some(target_board) = Board::find(target_column.board_id).await? else {
        laravel::abort!(404);
    };

    if !BoardPolicy::manage(user, &target_board) {
        laravel::abort!(404);
    }

    if target_column.board_id != source_board.id {
        invalid!(column_id => "Target column must belong to the same board.");
    }

    let card_id = card.id;
    let source_column_id = source_column.id;
    let same_column = target_column.id == source_column_id;

    db::transaction(async |_| {
        let mut source_cards = Card::query()
            .filter(Card::column_id.eq(source_column_id))
            .order_by(Card::position.asc())
            .order_by(Card::id.asc())
            .get()
            .await?;

        if same_column {
            let source_len = i64::try_from(source_cards.len())?;
            if target_position < 0 || target_position >= source_len {
                invalid!(position => "Target position is out of bounds.");
            }

            let Some(current_idx) = source_cards.iter().position(|item| item.id == card_id) else {
                laravel::abort!(404);
            };
            let moved = source_cards.remove(current_idx);
            let insert_idx = usize::try_from(target_position)?;
            source_cards.insert(insert_idx, moved);

            let updated = compact_column_cards(source_cards, Some(card_id)).await?;
            return updated.or_abort(404);
        }

        let mut dest_cards = Card::query()
            .filter(Card::column_id.eq(target_column.id))
            .order_by(Card::position.asc())
            .order_by(Card::id.asc())
            .get()
            .await?;

        let dest_len = i64::try_from(dest_cards.len())?;
        if target_position < 0 || target_position > dest_len {
            invalid!(position => "Target position is out of bounds.");
        }

        let Some(current_idx) = source_cards.iter().position(|item| item.id == card_id) else {
            laravel::abort!(404);
        };
        let moved = source_cards.remove(current_idx);
        compact_column_cards(source_cards, None).await?;

        let insert_idx = usize::try_from(target_position)?;
        dest_cards.insert(insert_idx, moved);

        let mut updated_moved = None;
        for (idx, mut item) in dest_cards.into_iter().enumerate() {
            let next_pos = i64::try_from(idx)?;
            if item.id == card_id {
                update!(item {
                    column_id: target_column.id,
                    position: next_pos,
                })
                .await?;
                updated_moved = Some(item);
            } else if item.position != next_pos {
                update!(item { position: next_pos }).await?;
            }
        }

        updated_moved.or_abort(404)
    })
    .await
}

fn normalize_description(description: Option<&str>) -> Option<String> {
    description.and_then(|value| {
        let trimmed = value.trim();
        (!trimmed.is_empty()).then(|| trimmed.to_owned())
    })
}

async fn compact_column_cards(cards: Vec<Card>, return_card_id: Option<u64>) -> laravel::Result<Option<Card>> {
    let mut tracked = None;

    for (idx, mut item) in cards.into_iter().enumerate() {
        let next_pos = i64::try_from(idx)?;
        if item.position != next_pos {
            update!(item { position: next_pos }).await?;
        }
        if return_card_id == Some(item.id) {
            tracked = Some(item);
        }
    }

    Ok(tracked)
}
