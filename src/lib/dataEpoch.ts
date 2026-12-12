/**
 * Veri sürümü sayacı: Supabase verisi bellekteki veri setlerine uygulandığında artar.
 * `memoEpoch` ile sarılan türetilmiş değerler (ulusal ortalamalar vb.) sayaç değişince yeniden hesaplanır.
 */
let epoch = 0;
export const bumpEpoch = () => {
  epoch += 1;
};
export const currentEpoch = () => epoch;

export function memoEpoch<T>(fn: () => T): () => T {
  let at = -1;
  let value: T;
  return () => {
    if (at !== epoch) {
      value = fn();
      at = epoch;
    }
    return value;
  };
}
