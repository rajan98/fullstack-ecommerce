/** "Size guide" button opening the size chart table and how-to-measure image. */
import { Ruler } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export type SizeChart = {
  name: string;
  unit: 'in' | 'cm';
  columns: string[];
  rows: string[][];
  notes: string | null;
  imageUrl: string | null;
};

export function SizeGuideDialog({ chart }: { chart: SizeChart }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="link" size="sm" className="px-0">
          <Ruler /> Size guide
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{chart.name}</DialogTitle>
          <DialogDescription>
            Measurements in {chart.unit === 'in' ? 'inches' : 'centimetres'}.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-center text-sm">
            <thead>
              <tr className="border-b">
                {chart.columns.map((column) => (
                  <th key={column} scope="col" className="p-2 font-semibold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((row, r) => (
                <tr key={r} className="border-b last:border-0">
                  {row.map((cell, c) => (
                    <td key={c} className="p-2">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {chart.imageUrl && (
          <Image
            src={chart.imageUrl}
            alt="How to measure"
            width={600}
            height={600}
            className="h-auto w-full rounded-lg"
          />
        )}
        {chart.notes && <p className="text-sm text-muted-foreground">{chart.notes}</p>}
      </DialogContent>
    </Dialog>
  );
}
