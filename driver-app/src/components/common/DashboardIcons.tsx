import React from "react";
import Svg, { Path, Circle, Rect } from "react-native-svg";

interface IconProps {
  color?: string;
  size?: number;
}

/**
 * Modern Sun Icon with glowing radiating rays
 */
export const SunIcon: React.FC<IconProps> = ({ color = "#F59E0B", size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="5" fill={color} stroke={color} strokeWidth="1.5" />
    <Path
      d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </Svg>
);

/**
 * Modern Moon Icon with sleek crescent curvature
 */
export const MoonIcon: React.FC<IconProps> = ({ color = "#6366F1", size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
      fill={color}
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Financial Earnings / Rupee Wallet Icon
 */
export const EarningsIcon: React.FC<IconProps> = ({ color = "#059669", size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="2"
      y="5"
      width="20"
      height="14"
      rx="3"
      stroke={color}
      strokeWidth="2"
      fill="none"
    />
    <Path
      d="M2 10h20"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
    {/* Clean Rupee symbol */}
    <Path
      d="M9 13.5h3.5M9 15h3.5M9 13.5c1 0 1.8.4 1.8 1.2 0 1-.8 1.3-1.8 1.3h-.5l2 3"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Logistics Delivery Truck Icon
 */
export const TripsTruckIcon: React.FC<IconProps> = ({ color = "#4F46E5", size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Trailer Body */}
    <Rect
      x="2"
      y="6"
      width="11"
      height="10"
      rx="1.5"
      stroke={color}
      strokeWidth="2"
      fill="none"
    />
    {/* Cab */}
    <Path
      d="M13 9h4.5a1 1 0 0 1 .8.4l2.2 3a1 1 0 0 1 .2.6V16h-7.7"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Wheels */}
    <Circle cx="5.5" cy="17.5" r="2" stroke={color} strokeWidth="1.8" fill="none" />
    <Circle cx="17.5" cy="17.5" r="2" stroke={color} strokeWidth="1.8" fill="none" />
  </Svg>
);

/**
 * Duty Hours / Timer Stopwatch Icon
 */
export const DutyHoursIcon: React.FC<IconProps> = ({ color = "#0284C7", size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle
      cx="12"
      cy="13"
      r="8"
      stroke={color}
      strokeWidth="2"
      fill="none"
    />
    <Path
      d="M12 9v4l2.5 1.5"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Stopwatch crown */}
    <Path
      d="M10 2h4M12 2v3"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </Svg>
);

/**
 * Star Rating Badge Icon
 */
export const RatingStarIcon: React.FC<IconProps> = ({ color = "#D97706", size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
      fill={color}
      stroke={color}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Active Route Navigation Arrow
 */
export const RouteArrowIcon: React.FC<IconProps> = ({ color = "#4F46E5", size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 11l19-9-9 19-2-8-8-2z"
      fill={color}
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Headset / Support Icon for Quick Actions
 */
export const SupportIcon: React.FC<IconProps> = ({ color = "#4F46E5", size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 18v-6a9 9 0 0 1 18 0v6"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3v5z"
      fill={color}
    />
  </Svg>
);

/**
 * Resume / Play Trip Navigation Icon
 */
export const ResumePlayIcon: React.FC<IconProps> = ({ color = "#4F46E5", size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
    <Path d="M10 8l6 4-6 4V8z" fill={color} />
  </Svg>
);

