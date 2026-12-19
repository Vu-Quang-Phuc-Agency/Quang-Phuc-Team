"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { setMaterialFavoriteAction } from "../actions";

type Props = {
  materialId: string;
  favorite: boolean;
  /** Stops the click from also opening the card link. */
  className?: string;
  size?: "icon" | "sm";
};

/** Member heart toggle. Invalidates every materials query so the lists and the detail stay in step. */
export function FavoriteButton({ materialId, favorite, className, size = "icon" }: Props) {
  const queryClient = useQueryClient();
  // Optimistic value while a toggle is in flight or just finished; null means "use the prop".
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const isFavorite = optimistic ?? favorite;
  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      const result = await setMaterialFavoriteAction({ id: materialId, favorite: next });
      if (!result.ok) throw new Error(result.error.message);
      return result.data;
    },
    onMutate: (next) => setOptimistic(next),
    onSuccess: (data) => {
      setOptimistic(data.favorite);
      toast.success(data.favorite ? "Đã thêm vào Yêu thích." : "Đã bỏ khỏi Yêu thích.");
      void queryClient.invalidateQueries({ queryKey: ["materials"] });
      void queryClient.invalidateQueries({ queryKey: ["material", materialId] });
    },
    onError: (error, next) => {
      setOptimistic(!next);
      toast.error(error.message);
    },
  });

  return (
    <Button
      type="button"
      variant="secondary"
      size={size === "icon" ? "icon" : "sm"}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? "Bỏ khỏi Yêu thích" : "Thêm vào Yêu thích"}
      loading={mutation.isPending}
      className={cn("bg-card/90 backdrop-blur-sm", className)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        mutation.mutate(!isFavorite);
      }}
    >
      <Heart className={cn(isFavorite && "fill-danger-solid text-danger-solid")} aria-hidden />
      {size === "sm" ? (isFavorite ? "Đã thích" : "Yêu thích") : null}
    </Button>
  );
}
