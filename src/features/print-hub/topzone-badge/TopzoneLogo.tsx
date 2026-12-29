import React from 'react';

interface TopzoneLogoProps {
    className?: string;
}

/**
 * Logo TopZone by thegioididong.com dạng SVG vector sắc nét,
 * hiển thị chính xác ở mọi tỷ lệ phóng to / in ấn 54x86mm.
 */
export const TopzoneLogo: React.FC<TopzoneLogoProps> = ({ className = 'w-full h-auto' }) => {
    return (
        <svg
            viewBox="0 0 360 112"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            role="img"
            aria-label="TopZone by thegioididong.com"
        >
            {/* "top" in crisp white */}
            <g fill="#FFFFFF">
                {/* t */}
                <path d="M22 18h10v16h13v8H32v28c0 6.5 3.2 9.5 9.2 9.5 2.1 0 3.8-.3 5.2-.9v8.4c-2 .8-4.5 1.3-7.3 1.3-11 0-17.1-6.1-17.1-17.8V42H12v-8h10V18z" />
                {/* o */}
                <path d="M77.5 33.5c15.6 0 27.6 11.7 27.6 27.3 0 15.6-12 27.4-27.6 27.4-15.6 0-27.6-11.8-27.6-27.4 0-15.6 12-27.3 27.6-27.3zm0 9c-10.3 0-17.8 7.7-17.8 18.3 0 10.6 7.5 18.4 17.8 18.4s17.8-7.8 17.8-18.4c0-10.6-7.5-18.3-17.8-18.3z" />
                {/* p */}
                <path d="M114 34.5h9.4v7.6h.3c3.3-5.2 9.6-8.6 17.4-8.6 14.2 0 25 11.6 25 27.3 0 15.7-10.8 27.4-25 27.4-7.6 0-13.8-3.2-17.2-8.2h-.3v25.8H114V34.5zm25.9 8c-9.8 0-16.8 7.7-16.8 18.3 0 10.6 7 18.4 16.8 18.4 9.7 0 16.5-7.8 16.5-18.4 0-10.6-6.8-18.3-16.5-18.3z" />
            </g>

            {/* "Z" in vibrant red */}
            <path
                d="M174 37.5h41.5c2.2 0 3.4 2.3 1.9 4.2l-30.8 36.8h30.2c2.5 0 4.5 2 4.5 4.4s-2 4.4-4.5 4.4h-41c-2.6 0-4-2.8-2.3-4.8l30.7-36.2H174c-2.5 0-4.4-2-4.4-4.4s1.9-4.4 4.4-4.4z"
                fill="#E31C23"
            />

            {/* "O" in vibrant green */}
            <path
                d="M235.5 29.2c11.8 0 19.6 10.2 19.6 24.4 0 14.4-7.8 24.8-19.6 24.8s-19.7-10.4-19.7-24.8c0-14.2 7.9-24.4 19.7-24.4zm0 11.4c-4.7 0-8.2 5.4-8.2 13 0 7.7 3.5 13.4 8.2 13.4 4.8 0 8.2-5.7 8.2-13.4 0-7.6-3.4-13-8.2-13z"
                fill="#19A949"
                transform="rotate(-4 235.5 53.8)"
            />

            {/* "N" in bright sky blue */}
            <path
                d="M261.5 20.5c0-3.2 2.4-5.7 5.5-5.7 2.5 0 4.5 1.4 5.5 3.8l18.3 49.4-.4-51.8c0-3.1 2.4-5.5 5.4-5.5 3.1 0 5.5 2.4 5.5 5.5l.6 72.1c0 3.2-2.4 5.7-5.5 5.7-2.6 0-4.6-1.5-5.5-3.9L272.5 40.3l.4 51c0 3.1-2.4 5.5-5.5 5.5s-5.4-2.4-5.4-5.5l-.5-70.8z"
                fill="#1DA1E2"
                transform="rotate(-7 282 54)"
            />

            {/* "E" in bright magenta */}
            <path
                d="M312.5 28.5h22.5c2.4 0 4.2 1.8 4.2 4.1 0 2.3-1.8 4.1-4.2 4.1h-13.8v14.8h12.2c2.3 0 4.1 1.7 4.1 4s-1.8 4-4.1 4h-12.2v16.1h14.4c2.4 0 4.2 1.8 4.2 4.1s-1.8 4.1-4.2 4.1h-23.1c-2.5 0-4.4-1.9-4.4-4.3V32.8c0-2.4 1.9-4.3 4.4-4.3z"
                fill="#C4259E"
                transform="rotate(-6 325 56)"
            />

            {/* "by [dot-icon] thegioididong.com" */}
            <g transform="translate(132, 86)">
                <text
                    x="0"
                    y="15"
                    fill="#FFD400"
                    fontFamily="Roboto, Arial, sans-serif"
                    fontSize="11.5"
                    fontStyle="italic"
                    fontWeight="600"
                >
                    by
                </text>
                {/* Yellow circular TGDD emblem */}
                <circle cx="27" cy="11" r="8.5" fill="#FFD400" />
                <g fill="#221F1F">
                    <rect x="24.3" y="6.3" width="2.2" height="2.2" />
                    <rect x="27.2" y="6.3" width="2.2" height="2.2" />
                    <rect x="25.8" y="8.8" width="2.2" height="2.2" />
                    <rect x="28.6" y="8.8" width="2.2" height="2.2" />
                    <rect x="22.8" y="11.3" width="2.2" height="2.2" />
                    <rect x="27.2" y="11.3" width="2.2" height="2.2" />
                    <rect x="25.5" y="13.8" width="2.2" height="2.2" />
                </g>
                <text
                    x="41"
                    y="15"
                    fill="#FFD400"
                    fontFamily="Roboto, Arial, sans-serif"
                    fontSize="12.5"
                    fontStyle="italic"
                    fontWeight="900"
                    letterSpacing="-0.2"
                >
                    thegioididong
                </text>
                <text
                    x="119"
                    y="19"
                    fill="#FFD400"
                    fontFamily="Roboto, Arial, sans-serif"
                    fontSize="6.5"
                    fontStyle="italic"
                    fontWeight="700"
                >
                    .com
                </text>
            </g>
        </svg>
    );
};
