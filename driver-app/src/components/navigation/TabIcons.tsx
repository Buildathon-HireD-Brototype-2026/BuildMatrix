import React from "react";
import Svg, { Path, Circle, Rect } from "react-native-svg";

interface IconProps {
  color: string;
  size?: number;
}

export const HomeIcon: React.FC<IconProps> = ({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 10.182V20a2 2 0 0 0 2 2h4a1 1 0 0 0 1-1v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5a1 1 0 0 0 1 1h4a2 2 0 0 0 2-2v-9.818a2 2 0 0 0-.743-1.554l-6.8-5.343a2 2 0 0 0-2.474 0l-6.8 5.343A2 2 0 0 0 3 10.182Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const TripsIcon: React.FC<IconProps> = ({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="6" cy="19" r="3" stroke={color} strokeWidth="2" />
    <Circle cx="18" cy="5" r="3" stroke={color} strokeWidth="2" />
    <Path
      d="M12 19h4.5a3.5 3.5 0 0 0 0-7H7.5a3.5 3.5 0 0 1 0-7H12"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const WalletIcon: React.FC<IconProps> = ({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="2" y="5" width="20" height="15" rx="3" stroke={color} strokeWidth="2" />
    <Path d="M2 10h20" stroke={color} strokeWidth="2" />
    <Circle cx="16" cy="15" r="1.5" fill={color} />
  </Svg>
);

export const ProfileIcon: React.FC<IconProps> = ({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="8" r="4" stroke={color} strokeWidth="2" />
    <Path
      d="M5 20c0-3.866 3.134-7 7-7s7 3.134 7 7"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </Svg>
);

export const CalendarTabIcon: React.FC<IconProps> = ({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="18" rx="3" stroke={color} strokeWidth="2" />
    <Path d="M16 2v4M8 2v4M3 10h18" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Circle cx="8" cy="14.5" r="1.2" fill={color} />
    <Circle cx="12" cy="14.5" r="1.2" fill={color} />
    <Circle cx="16" cy="14.5" r="1.2" fill={color} />
  </Svg>
);

