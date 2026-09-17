type Props = {
  isVeg: boolean;
  size?: "sm" | "md";
};

export default function DietaryDot({ isVeg, size = "sm" }: Props) {
  const dim = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";
  const dotDim = size === "sm" ? "w-2 h-2" : "w-2.5 h-2.5";
  const color = isVeg ? "border-green-600" : "border-red-600";
  const dotColor = isVeg ? "bg-green-600" : "bg-red-600";

  return (
    <span
      className={`inline-flex items-center justify-center ${dim} border-2 ${color} rounded-sm flex-shrink-0`}
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      aria-label={isVeg ? "Vegetarian" : "Non-Vegetarian"}
    >
      <span className={`${dotDim} ${dotColor} rounded-full`} />
    </span>
  );
}
