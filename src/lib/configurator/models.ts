export interface PartitionModel {
  id: string;
  code: string;
  /** Надбавка к цене за створку */
  price: number;
  image: string;
}

// Файлы названы по коду BR ALP. У исходных рендеров 00006 и 00004 номера обратные:
// BR ALP 04 — две горизонтали, BR ALP 06 — сетка 2 × 5.
export const PARTITION_MODELS: PartitionModel[] = [
  { id: "m1", code: "BR ALP 01", price: 0, image: "/img/models/alp-01.webp" },
  { id: "m2", code: "BR ALP 02", price: 2310, image: "/img/models/alp-02.webp" },
  { id: "m3", code: "BR ALP 03", price: 2888, image: "/img/models/alp-03.webp" },
  { id: "m4", code: "BR ALP 04", price: 4042, image: "/img/models/alp-04.webp" },
  { id: "m5", code: "BR ALP 05", price: 1732, image: "/img/models/alp-05.webp" },
  { id: "m6", code: "BR ALP 06", price: 1155, image: "/img/models/alp-06.webp" },
  { id: "m7", code: "BR ALP 07", price: 1732, image: "/img/models/alp-07.webp" },
  { id: "m8", code: "BR ALP 08", price: 578, image: "/img/models/alp-08.webp" },
  { id: "m9", code: "BR ALP 09", price: 1155, image: "/img/models/alp-09.webp" },
  { id: "m10", code: "BR ALP 10", price: 4620, image: "/img/models/alp-10.webp" },
];
