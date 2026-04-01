import React, { useState } from "react";

import { twMerge } from "tailwind-merge";

import { FiEye } from "react-icons/fi";
import { FiEyeOff } from "react-icons/fi";

interface PasswordInputProps {
  label: string;
  value?: string;
  className?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
}
const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  onChange,
  className,
  value,
}) => {
  const [showPassword, setShowPassword] = useState(false);

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return (
    <div className="relative w-full max-w-md">
      <input
        required
        placeholder={label}
        type={showPassword ? "text" : "password"}
        onChange={onChange}
        value={value}
        className={twMerge(
          `w-full rounded-lg bg-neutral-800 p-2 pe-12 text-white`,
          className
        )}
      />
      <button
        type="button"
        className="absolute top-1/2 end-4 transform -translate-y-1/2"
        onClick={togglePasswordVisibility}
      >
        {showPassword ? <FiEyeOff size={20} /> : <FiEye size={20} />}
      </button>
    </div>
  );
};

export default PasswordInput;
