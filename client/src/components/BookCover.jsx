import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { assetUrl } from '../api';
import { classNames, coverTone } from '../utils';

export default function BookCover({ book, className }) {
  const [failed, setFailed] = useState(false);
  const cover = book?.cover_path ? assetUrl(book.cover_path) : null;
  const tone = coverTone(book?.category);

  return (
    <div className={classNames('book-cover', `cover-${tone}`, className)}>
      {cover && !failed ? (
        <img
          src={cover}
          alt={`Sampul ${book.title}`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="cover-fallback">
          <span className="cover-school">PUSTAKA IGN</span>
          <BookOpen size={24} className="cover-glyph" />
          <strong>{book?.title || 'Koleksi Buku'}</strong>
          <span className="cover-author">{book?.author || ''}</span>
          <span className="cover-category">{book?.category || ''}</span>
        </div>
      )}
    </div>
  );
}
