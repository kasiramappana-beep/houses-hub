import React from 'react';

export default function Loading() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white animate-[fadeOutLoader_0.6s_ease-in-out_4.2s_forwards]">
      <div className="text-center animate-[pulseScale_3s_ease-in-out_infinite]">
        <div className="mb-[30px] flex justify-center">
          <svg 
            className="w-[70px] fill-none stroke-[#2563eb] stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:100] [stroke-dashoffset:100] animate-[draw_2.5s_ease-out_forwards]" 
            viewBox="0 0 24 24"
          >
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
          </svg>
        </div>
        
        <h1 className="font-montserrat text-[2.2rem] uppercase [letter-spacing:4px] text-[#1e3a8a] m-0 opacity-0 animate-[fadeIn_1s_ease-out_0.8s_forwards]">
          House Hub
        </h1>
        <p className="font-playfair text-[1.4rem] italic mt-[10px] [background:linear-gradient(to_right,#1e3a8a_20%,#60a5fa_40%,#60a5fa_60%,#1e3a8a_80%)] [background-size:200%_auto] bg-clip-text text-transparent opacity-0 translate-y-[15px] animate-[slideUp_1s_ease-out_1.5s_forwards,shimmer_3s_linear_infinite_2.5s]">
          Find your next home
        </p>
      </div>
    </div>
  );
}
