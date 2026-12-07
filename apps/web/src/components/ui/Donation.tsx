
'use client';

import Image from 'next/image';
import { useState } from 'react';

export function Donation() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50 group">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Support APIHub"
          className="
            flex h-14 w-14 items-center justify-center
            rounded-full bg-blue-600 text-white
            shadow-lg shadow-blue-600/30
            transition-all duration-300
            hover:scale-110 hover:bg-blue-700
          "
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
              <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
              <line x1="6" y1="1" x2="6" y2="4"/>
              <line x1="10" y1="1" x2="10" y2="4"/>
              <line x1="14" y1="1" x2="14" y2="4"/>
            </svg>
        </button>
        <div className="
          absolute right-16 top-1/2
          -translate-y-1/2 translate-x-2
          whitespace-nowrap rounded-lg
          bg-gray-900 px-3 py-2
          text-sm font-medium text-white
          opacity-0 pointer-events-none
          shadow-lg transition-all duration-200
          group-hover:translate-x-0
          group-hover:opacity-100
        ">
          Support Us!
        </div>
      </div>
      {isOpen && (
        <div
          className="
            fixed inset-0 z-[60]
            flex items-center justify-center
            bg-black/60 p-4 backdrop-blur-sm
          "
          onClick={() => setIsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="donation-title"
            className="
              relative w-full max-w-sm
              overflow-hidden rounded-3xl
              bg-white shadow-2xl
              dark:bg-gray-900
            "
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close"
              className="
                absolute right-4 top-4 z-10
                flex h-8 w-8 items-center justify-center
                rounded-full bg-black/5
                text-gray-600 transition
                hover:bg-black/10
              "
            >
              ✕
            </button>

            <div className="p-6 text-center">
              <div className="mb-3 text-3xl">💙</div>

              <h2
                id="donation-title"
                className="
                  text-2xl font-bold
                  text-gray-900 dark:text-white
                "
              >
                Support APIHub
              </h2>

              <p className="
                mt-2 text-sm leading-relaxed
                text-gray-500 dark:text-gray-400
              ">
                Enjoying APIHub? Support our development
                and help us build better tools for developers.
              </p>
              <div className="
                mx-auto mt-5 w-full max-w-[280px]
                overflow-hidden rounded-xl
                border border-gray-200 bg-white
              ">
                <Image
                  src="/images/aba.jpg"
                  alt="ABA KHQR donation payment code"
                  width={904}
                  height={1280}
                  priority
                  className="h-auto w-full object-contain"
                />
              </div>
              <div className="mt-5 space-y-2">
                <p className="
                  text-sm font-semibold
                  text-gray-800 dark:text-gray-200
                ">
                  Scan to support us
                </p>

                <p className="
                  text-xs text-gray-400
                ">
                  Every contribution makes a difference.
                  Thank you for supporting APIHub!
                </p>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
}
