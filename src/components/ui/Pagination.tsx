import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({ page, pageSize, totalCount, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalCount <= pageSize && page === 1) return null;

  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, page * pageSize);

  return (
    <nav
      aria-label="Paginação"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-outline text-sm"
    >
      <p className="text-muted tabular-nums">
        Mostrando {startItem} a {endItem} de {totalCount} registros
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] sm:flex sm:items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="min-h-[44px] sm:min-h-[38px]"
          icon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
        >
          Anterior
        </Button>
        <span className="px-2 text-xs sm:text-sm text-on-surface text-center tabular-nums">
          Página {page} de {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="min-h-[44px] sm:min-h-[38px]"
        >
          Próxima
          <ChevronRight className="h-4 w-4 ml-1" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
