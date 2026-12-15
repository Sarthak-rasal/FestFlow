import Feed from "../Feed";

export default function FeedPage() {
  return (
    <div className="feed-page">
      <div className="page-head">
        <h1 className="display">Live feed</h1>
        <span className="live"><i /> New posts appear on their own</span>
      </div>
      <Feed />
    </div>
  );
}
