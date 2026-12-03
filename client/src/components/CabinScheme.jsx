import { useEffect, useState } from 'react';
import { BedDouble, Check, Sun } from 'lucide-react';
import { formatMoney } from '../utils/format.js';

export default function CabinScheme({ decks, selectedId, onSelect, passengers }) {
  const [deckId, setDeckId] = useState(decks[0]?.id ?? null);

  useEffect(() => {
    if (!decks.some((deck) => deck.id === deckId)) {
      setDeckId(decks[0]?.id ?? null);
    }
  }, [decks, deckId]);

  if (!decks.length) {
    return <p className="muted">Схема палуб для этого теплохода пока не заполнена.</p>;
  }

  const deck = decks.find((item) => item.id === deckId) || decks[0];

  return (
    <div className="cabin-scheme">
      <div className="deck-tabs" role="tablist" aria-label="Палубы">
        {decks.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === deck.id}
            className={item.id === deck.id ? 'active' : ''}
            onClick={() => setDeckId(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="deck-plan">
        <div className="deck-label">
          <span>Нос</span>
          <span>{deck.name}</span>
          <span>Корма</span>
        </div>
        <div className="cabin-grid">
          {deck.cabins.map((cabin) => {
            const unavailable = cabin.available < passengers;
            const selected = cabin.id === selectedId;
            return (
              <button
                key={cabin.id}
                type="button"
                disabled={unavailable}
                onClick={() => onSelect(cabin)}
                className={`cabin-tile ${selected ? 'selected' : ''} ${unavailable ? 'unavailable' : ''}`}
                title={
                  unavailable
                    ? 'Недостаточно свободных мест'
                    : `Каюта ${cabin.number}: ${formatMoney(cabin.price)}`
                }
              >
                <span className="cabin-number">{cabin.number}</span>
                <span className="cabin-category">{cabin.category}</span>
                <span className="cabin-info">
                  <BedDouble size={13} /> {cabin.capacity}
                  {cabin.hasBalcony && <Sun size={13} title="Балкон" />}
                </span>
                <span className="cabin-price">{formatMoney(cabin.price)}</span>
                {selected && <span className="cabin-check"><Check size={13} /></span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cabin-legend">
        <span><i className="legend-dot free" /> свободна</span>
        <span><i className="legend-dot selected" /> выбрана</span>
        <span><i className="legend-dot busy" /> нет мест</span>
        <span><Sun size={13} /> с балконом</span>
      </div>
    </div>
  );
}
