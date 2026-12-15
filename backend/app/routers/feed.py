from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Event, Post, PostLike, User
from app.schemas import Author, EventTag, LikeOut, PostIn, PostOut
from app.security import current_user, optional_user

router = APIRouter(prefix="/api/posts", tags=["live feed"])


def to_out(post: Post, likes: int, liked: bool, viewer: User | None) -> PostOut:
    return PostOut(
        id=post.id,
        text=post.text,
        created_at=post.created_at,
        author=Author(id=post.author.id, name=post.author.full_name, role=post.author.role),
        event=EventTag(id=post.event.id, title=post.event.title) if post.event else None,
        likes=likes,
        liked_by_me=liked,
        can_delete=bool(viewer and (viewer.id == post.author_id or viewer.role == "organizer")),
    )


@router.get("", response_model=list[PostOut])
def list_posts(
    event_id: int | None = None,
    limit: int = Query(30, ge=1, le=100),
    viewer: User | None = Depends(optional_user),
    db: Session = Depends(get_db),
):
    """Newest posts first. The app calls this every few seconds to stay live."""
    query = select(Post).options(selectinload(Post.author), selectinload(Post.event))
    if event_id:
        query = query.where(Post.event_id == event_id)
    posts = db.scalars(query.order_by(Post.id.desc()).limit(limit)).all()

    ids = [p.id for p in posts]
    # count likes for all these posts in one query
    counts = dict(
        db.execute(
            select(PostLike.post_id, func.count()).where(PostLike.post_id.in_(ids)).group_by(PostLike.post_id)
        ).all()
    )
    mine = set()
    if viewer:
        mine = set(db.scalars(select(PostLike.post_id).where(PostLike.post_id.in_(ids), PostLike.user_id == viewer.id)))

    return [to_out(p, counts.get(p.id, 0), p.id in mine, viewer) for p in posts]


@router.post("", response_model=PostOut, status_code=201)
def create_post(data: PostIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    text = data.text.strip()
    if not text:
        raise HTTPException(400, "Write something before posting")
    if data.event_id and db.get(Event, data.event_id) is None:
        raise HTTPException(404, "Event not found")

    post = Post(author_id=user.id, event_id=data.event_id, text=text)
    db.add(post)
    db.commit()
    db.refresh(post)
    return to_out(post, 0, False, user)


@router.post("/{post_id}/like", response_model=LikeOut)
def toggle_like(post_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if db.get(Post, post_id) is None:
        raise HTTPException(404, "Post not found")

    # if a like exists, remove it; otherwise add one
    removed = db.execute(delete(PostLike).where(PostLike.post_id == post_id, PostLike.user_id == user.id)).rowcount
    if not removed:
        db.add(PostLike(post_id=post_id, user_id=user.id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # a double-click already added the like; that's fine

    likes = db.scalar(select(func.count()).where(PostLike.post_id == post_id))
    liked = db.get(PostLike, (post_id, user.id)) is not None
    return LikeOut(likes=likes, liked=liked)


@router.delete("/{post_id}", status_code=204)
def delete_post(post_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(404, "Post not found")
    if post.author_id != user.id and user.role != "organizer":
        raise HTTPException(403, "You can only delete your own posts")
    db.execute(delete(PostLike).where(PostLike.post_id == post_id))
    db.delete(post)
    db.commit()
