import React, { useState } from 'react';
import {
  Store, ClipboardList, Search, Bell, MessageSquare, User, Menu, X, 
  BarChart as BarChartIcon, 
  Calendar, Package, Activity
} from 'lucide-react'; 
import { Link } from "react-router-dom";
// --- 1. Data & Chart Dimensions ---
// Data for Bar Chart
const barChartData = [
  { name: 'Page A', pv: 2400, uv: 4000, amt: 2400 }, 
  { name: 'Page B', pv: 1398, uv: 3000, amt: 2210 },
  { name: 'Page C', pv: 9800, uv: 2000, amt: 2290 },
  { name: 'Page D', pv: 3908, uv: 2780, amt: 2000 },
  { name: 'Page E', pv: 4800, uv: 1890, amt: 2181 },
  { name: 'Page F', pv: 3800, uv: 2390, amt: 2500 },
  { name: 'Page G', pv: 4300, uv: 3490, amt: 2100 },
];

// Data for Pie Chart (from user prompt)
const pieChartData = [
  { name: 'Group A', value: 400 },
  { name: 'Group B', value: 300 },
  { name: 'Group C', value: 300 },
  { name: 'Group D', value: 200 },
];
const PIE_COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];
const TOTAL_PIE_VALUE = pieChartData.reduce((sum, entry) => sum + entry.value, 0);


// Fixed SVG dimensions for the viewBox
const SVG_WIDTH = 1000;
const SVG_HEIGHT = 300;
const PADDING = 40; 
const MAX_VALUE = 10000; 

const chartAreaWidth = SVG_WIDTH - PADDING * 2;
const chartAreaHeight = SVG_HEIGHT - PADDING * 2;
const numDataPoints = barChartData.length;
const groupSpacing = chartAreaWidth / numDataPoints;
const yAxisBase = SVG_HEIGHT - PADDING;

// --- Helper functions for Arc Geometry ---

// Converts polar coordinates (angle, radius) to Cartesian coordinates (x, y)
const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
    // Angle correction: SVG starts at 3 o'clock (0 deg), we want 12 o'clock (90 deg)
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return {
        x: centerX + (radius * Math.cos(angleInRadians)),
        y: centerY + (radius * Math.sin(angleInRadians))
    };
};

// Generates the SVG path 'd' attribute for a donut slice (arc)
const getArcPath = (cx, cy, innerRadius, outerRadius, startAngle, endAngle) => {
    const start = polarToCartesian(cx, cy, outerRadius, endAngle);
    const end = polarToCartesian(cx, cy, outerRadius, startAngle);
    const innerStart = polarToCartesian(cx, cy, innerRadius, endAngle);
    const innerEnd = polarToCartesian(cx, cy, innerRadius, startAngle);

    // Large arc flag: 1 if sweep > 180 degrees, 0 otherwise
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

    // M (outer-start) A (outer-radius, outer-radius) 0 (large-arc-flag) 0 (sweep-flag) (outer-end) L (inner-end) A (inner-radius, inner-radius) 0 (large-arc-flag) 1 (sweep-flag) (inner-start) Z
    const path = [
        // 1. Move to the start point of the outer arc (End angle coordinate)
        `M ${start.x} ${start.y}`,
        // 2. Draw the outer arc
        `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`,
        // 3. Line to the end point of the inner arc (Start angle coordinate)
        `L ${innerEnd.x} ${innerEnd.y}`,
        // 4. Draw the inner arc (sweep flag 1 to draw it backwards/clockwise)
        `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 1 ${innerStart.x} ${innerStart.y}`,
        // 5. Close the path
        "Z"
    ].join(" ");

    return path;
};

// Calculates the position for the percentage label
const getLabelPosition = (cx, cy, innerRadius, outerRadius, midAngle) => {
    const angleInRadians = (midAngle - 90) * Math.PI / 180.0;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5; // Midpoint radius
    
    return {
        x: cx + radius * Math.cos(angleInRadians),
        y: cy + radius * Math.sin(angleInRadians),
    };
};


// --- 2. Custom SVG Pie Chart Component ---
const SimpleSvgPieChart = () => {
    // Chart geometry settings (INCREASED SIZE)
    const PIE_RADIUS = 180; // Increased from 120
    const PIE_INNER_RADIUS = 110; // Increased from 70
    const PIE_CENTER_X = SVG_WIDTH / 2; // 500
    const PIE_CENTER_Y = SVG_HEIGHT / 2; // 150
    const [activeIndex, setActiveIndex] = useState(null);

    let currentAngle = 0; // Start at 0 degrees (12 o'clock position)

    // Pre-calculate all slice data, paths, and label positions
    const slices = pieChartData.map((entry, index) => {
        const percent = entry.value / TOTAL_PIE_VALUE;
        const sweepAngle = percent * 360;
        const startAngle = currentAngle;
        const endAngle = currentAngle + sweepAngle;
        const midAngle = startAngle + (sweepAngle / 2);

        const pathD = getArcPath(
            PIE_CENTER_X, PIE_CENTER_Y, 
            PIE_INNER_RADIUS, PIE_RADIUS, 
            startAngle, endAngle
        );
        
        const labelPos = getLabelPosition(
            PIE_CENTER_X, PIE_CENTER_Y, 
            PIE_INNER_RADIUS, PIE_RADIUS, 
            midAngle
        );

        currentAngle = endAngle;

        return {
            ...entry,
            pathD,
            color: PIE_COLORS[index % PIE_COLORS.length],
            percent,
            labelPos,
        };
    });

    // Custom HTML Tooltip
    const Tooltip = () => {
        if (activeIndex === null) return null;
        
        const activeSlice = slices[activeIndex];

        // Position tooltip to the right of the chart center
        const tooltipStyle = {
            left: '50%',
            top: '50%',
            transform: `translate(10px, -50%)`, // Offset from center
        };

        return (
            <div 
                className="absolute z-10 p-3 bg-[#3a475a] border border-pink-400 rounded-lg shadow-xl pointer-events-none text-xs"
                style={tooltipStyle}
            >
                <p className="font-bold text-white mb-1">Group: {activeSlice.name}</p>
                <div className="flex items-center text-pink-400">
                    <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: activeSlice.color }}></span>
                    <span className='font-medium'>Value:</span> 
                    <span className='ml-2 font-bold'>{activeSlice.value}</span>
                </div>
                <div className="flex items-center text-pink-400 mt-1">
                    <span className='font-medium'>Share:</span> 
                    <span className='ml-2 font-bold'>{(activeSlice.percent * 100).toFixed(1)}%</span>
                </div>
            </div>
        );
    };


    return (
        <div className="w-full h-full relative flex items-center justify-center" style={{ minHeight: `${SVG_HEIGHT}px` }}>
            <svg 
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} 
                className="w-full h-full relative z-10"
            >
                {/* Center Circle Text (Total Value) */}
                <text 
                    x={PIE_CENTER_X} y={PIE_CENTER_Y} 
                    textAnchor="middle" 
                    dominantBaseline="middle"
                    className='text-white fill-current'
                    fontSize="40" // Increased from 30
                    fontWeight="bold"
                >
                    {TOTAL_PIE_VALUE}
                </text>
                <text 
                    x={PIE_CENTER_X} y={PIE_CENTER_Y + 45} // Adjusted position
                    textAnchor="middle" 
                    dominantBaseline="middle"
                    className='text-gray-400 fill-current'
                    fontSize="22" // Increased from 18
                >
                    Total
                </text>

                {/* Pie Slices */}
                {slices.map((slice, index) => (
                    <g 
                        key={slice.name} 
                        onMouseEnter={() => setActiveIndex(index)}
                        onMouseLeave={() => setActiveIndex(null)}
                        className="cursor-pointer transition-all duration-200"
                        // Add scale transformation on hover
                        transform={activeIndex === index ? 'scale(1.05)' : 'scale(1)'}
                        style={{ transformOrigin: `${PIE_CENTER_X}px ${PIE_CENTER_Y}px` }}
                    >
                        <path 
                            d={slice.pathD} 
                            fill={slice.color} 
                            opacity={activeIndex === index ? 0.9 : 1}
                        />

                        {/* Percentage Label (INCREASED SIZE) */}
                        <text
                            x={slice.labelPos.x}
                            y={slice.labelPos.y}
                            fill="#FFFFFF"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="16" // Increased from 14
                            fontWeight="bold"
                        >
                            {`${(slice.percent * 100).toFixed(0)}%`}
                        </text>
                    </g>
                ))}
            </svg>
            
            {/* HTML Tooltip Box */}
            <Tooltip />

             {/* Legend (rendered outside SVG for easier positioning) */}
            <div className="absolute top-4 right-4 text-sm text-[#9ca3af] p-3 rounded-xl bg-[#263043] shadow-lg">
                {slices.map((slice) => (
                    <div key={slice.name} className="flex items-center mb-1">
                        <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: slice.color }}></span>
                        {slice.name}
                    </div>
                ))}
            </div>
        </div>
    );
};


// --- 3. Custom SVG Bar Chart Component (Unchanged logic, will scale with container) ---
const SimpleSvgBarChart = () => {
  const [hoverIndex, setHoverIndex] = useState(null);
  
  // Bar chart logic uses barChartData
  const chartData = barChartData; 
  const yAxisBase = SVG_HEIGHT - PADDING;

  // Function to calculate bar properties within the 1000x300 viewBox
  const getBarProperties = (dataPoint, index) => {
    
    const barWidth = groupSpacing * 0.35; 
    const gap = 8; 
    const groupWidth = barWidth * 2 + gap;

    // Calculate the starting X position of the bar group, centering within its segment
    const segmentStart = PADDING + (index * groupSpacing);
    const groupStartX = segmentStart + (groupSpacing - groupWidth) / 2;

    // Bar 1 (PV)
    const height1 = (dataPoint.pv / MAX_VALUE) * chartAreaHeight;
    const y1 = yAxisBase - height1;
    const x1 = groupStartX;

    // Bar 2 (UV)
    const height2 = (dataPoint.uv / MAX_VALUE) * chartAreaHeight;
    const y2 = yAxisBase - height2;
    const x2 = groupStartX + barWidth + gap;

    return { 
      bar1: { x: x1, y: y1, width: barWidth, height: height1 },
      bar2: { x: x2, y: y2, width: barWidth, height: height2 },
      labelX: groupStartX + groupWidth / 2,
    };
  };

  return (
    <div className="w-full h-full relative" style={{ minHeight: `${SVG_HEIGHT}px` }}>
      <svg viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} className="w-full h-full">
        
        {/* --- Axes and Grid --- */}
        <line x1={PADDING} y1={yAxisBase} x2={SVG_WIDTH} y2={yAxisBase} stroke="#4a5568" strokeWidth="2" />
        <line x1={PADDING} y1={0} x2={PADDING} y2={yAxisBase} stroke="#4a5568" strokeWidth="2" />
        
        {/* Y-Axis Labels and Grid Lines */}
        {[0, 2500, 5000, 7500, 10000].map((label, i) => {
          const yPos = yAxisBase - ((label / MAX_VALUE) * chartAreaHeight);
          
          return (
            <g key={label}>
              {/* Grid Line */}
              {i > 0 && (
                <line 
                  x1={PADDING} y1={yPos} x2={SVG_WIDTH} y2={yPos} 
                  stroke="#4a5568" strokeWidth="1" strokeDasharray="3 3"
                />
              )}
              {/* Label */}
              <text 
                x={PADDING - 10} 
                y={yPos + 5} 
                textAnchor="end" 
                fontSize="16" 
                fill="#9ca3af"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* --- Bars and X-Axis Labels --- */}
        {chartData.map((d, index) => {
          const { bar1, bar2, labelX } = getBarProperties(d, index);
          
          if (bar1.height <= 0 || bar2.height <= 0) return null; // Safety check

          return (
            <g 
              key={d.name} 
              onMouseEnter={() => setHoverIndex(index)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              {/* Bar 1 (PV) */}
              <rect
                x={bar1.x} y={bar1.y} width={bar1.width} height={bar1.height}
                fill="#8884d8"
                rx="3"
                className={`transition-all duration-150 ${hoverIndex === index ? 'opacity-80' : 'opacity-100'}`}
              />

              {/* Bar 2 (UV) */}
              <rect
                x={bar2.x} y={bar2.y} width={bar2.width} height={bar2.height}
                fill="#82ca9d"
                rx="3"
                className={`transition-all duration-150 ${hoverIndex === index ? 'opacity-80' : 'opacity-100'}`}
              />
              
              {/* X-Axis Label */}
              <text 
                x={labelX} 
                y={yAxisBase + 25} 
                textAnchor="middle" 
                fontSize="16" 
                fill="#9ca3af"
              >
                {d.name}
              </text>
            </g>
          );
        })}
      </svg>
      
      {/* Legend (outside SVG for easier positioning) */}
      <div className="absolute top-4 right-4 flex justify-end space-x-6 text-sm text-[#9ca3af]">
        <div className="flex items-center">
          <span className="w-4 h-4 rounded-full bg-[#8884d8] mr-2"></span>
          PV
        </div>
        <div className="flex items-center">
          <span className="w-4 h-4 rounded-full bg-[#82ca9d] mr-2"></span>
          UV
        </div>
      </div>

      {/* Custom Tooltip (Overlaying the chart area) */}
      {hoverIndex !== null && (
        <div 
          className="absolute z-10 p-2 bg-[#263043] border border-gray-600 rounded shadow-lg transition-opacity duration-100"
          style={{ 
            bottom: SVG_HEIGHT / 2 - 50, 
            left: '50%', 
            transform: 'translateX(-50%)',
            pointerEvents: 'none', 
            width: '150px'
          }}
        >
          <p className="text-white font-bold text-sm mb-1">{chartData[hoverIndex].name}</p>
          <p className="text-[#8884d8] text-xs">PV: {chartData[hoverIndex].pv}</p>
          <p className="text-[#82ca9d] text-xs">UV: {chartData[hoverIndex].uv}</p>
        </div>
      )}
    </div>
  );
};


// --- Main App Component ---
const App = () => {

  const [open, setOpen] = useState(false);

  const toggleSidebar = () => setOpen(!open);

  return (
    <div className="flex min-h-screen bg-[#1d2634] font-['Inter']">

      {/* SIDEBAR */}
      <div
        className={`
          bg-[#263043] h-screen w-[250px] flex-col fixed md:static top-0 left-0 z-50
          transition-transform duration-300 transform
          ${open ? "translate-x-0" : "-translate-x-full md:translate-x-0"} 
        `}
      >
        {/* Store Header */}
        <div className="flex items-center justify-between p-6">
          <div className="flex items-center gap-2">
            <Store className="text-3xl text-pink-400" /> 
            <h1 className="text-3xl text-white font-bold">Store</h1>
          </div>

          {/* Close button (mobile) */}
          <X
            className="text-3xl text-white md:hidden cursor-pointer hover:text-pink-400"
            onClick={toggleSidebar}
            />
        </div>

        {/* Sidebar Menu */}
   {/* Sidebar Menu */}
<div className='flex flex-col mt-[60px] gap-[20px]'>

  <div className='flex gap-3 items-center p-6 text-white cursor-pointer hover:bg-[#1d2634] rounded-lg'>
    <ClipboardList className='text-2xl text-white' /> 
    <h1 className='text-2xl font-bold text-white'>Dashboard</h1>
  </div>

  <div className='flex gap-3 items-center p-6 text-white cursor-pointer hover:bg-[#1d2634] rounded-lg'>
    <BarChartIcon className='text-2xl text-white' />
    <h1 className='text-2xl font-bold text-white'>Charts</h1>
  </div>

  <div className='flex gap-3 items-center p-6 text-white cursor-pointer hover:bg-[#1d2634] rounded-lg'>
    <Calendar className='text-2xl text-white' />
    <h1 className='text-2xl font-bold text-white'>Reports</h1>
  </div>

  <Link to="/calendar">
    <div className="flex gap-3 items-center p-6 text-white cursor-pointer hover:bg-[#1d2634] rounded-lg">
      <Calendar className="text-2xl text-white" />
      <h1 className='text-2xl font-bold text-white'>Calendar</h1>
    </div>
  </Link>

</div>


      </div>

      {/* OVERLAY for mobile view when sidebar is open */}
      {open && (
        <div 
          className="fixed inset-0 bg-black opacity-50 z-40 md:hidden"
          onClick={toggleSidebar}
        ></div>
      )}

      {/* DASHBOARD PAGE */}
      <div className="flex-1 bg-[#1d2634] p-6 w-full">

        {/* TOP BAR (Header) */}
        <div className='flex justify-between items-center mb-6 p-2 rounded-xl bg-[#263043] shadow-xl'>

          {/* Left side: Hamburger and Search */}
          <div className='flex items-center gap-4 text-white font-bold text-2xl'>

            {/* Hamburger (Mobile) */}
            <div className='md:hidden cursor-pointer p-1 rounded hover:bg-gray-700 transition-colors' onClick={toggleSidebar}>
              <Menu className='text-3xl' />
            </div>

            {/* Search Input */}
            <div className='flex items-center w-full max-w-sm md:max-w-md'>
                <Search className='text-lg text-gray-400 mr-3' />
                <input
                    type="text"
                    className="w-full bg-transparent outline-none text-white text-base py-2 placeholder-gray-400 border-b border-gray-600 focus:border-pink-400 transition-colors"
                    placeholder="Search anything..."
                />
            </div>
          </div>

          {/* Right icons (Notifications & Profile) */}
          <div className='flex gap-5 text-white text-2xl'>
            <Bell className='cursor-pointer hover:text-pink-400 transition-colors' /> 
            <MessageSquare className='cursor-pointer hover:text-pink-400 transition-colors' />
            <User className='cursor-pointer text-3xl hover:text-pink-400 transition-colors' />
          </div>
        </div>

        {/* DASHBOARD TITLE */}
        <h1 className='text-3xl font-extrabold text-white mb-6'>DASHBOARD</h1>

        {/* CARDS */}
        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'>

          {/* Products Card */}
          <div className='bg-pink-500 h-[180px] p-4 rounded-xl shadow-lg transform hover:scale-[1.02] transition-transform duration-300'>
            <div className='flex justify-between'>
              <h2 className='text-white text-xl font-extrabold opacity-90'>PRODUCTS</h2>
              <Package className='text-white text-4xl opacity-70' />
            </div>
            <h1 className='text-5xl text-white mt-8 font-black'>249</h1>
          </div>

          {/* Orders Card */}
          <div className='bg-blue-500 h-[180px] p-4 rounded-xl shadow-lg transform hover:scale-[1.02] transition-transform duration-300'>
            <div className='flex justify-between'>
              <h2 className='text-white text-xl font-extrabold opacity-90'>ORDERS</h2>
              <ClipboardList className='text-white text-4xl opacity-70' />
            </div>
            <h1 className='text-5xl text-white mt-8 font-black'>120</h1>
          </div>

          {/* Users Card */}
          <div className='bg-green-600 h-[180px] p-4 rounded-xl shadow-lg transform hover:scale-[1.02] transition-transform duration-300'>
            <div className='flex justify-between'>
              <h2 className='text-white text-xl font-extrabold opacity-90'>USERS</h2>
              <User className='text-white text-4xl opacity-70' />
            </div>
            <h1 className='text-5xl text-white mt-8 font-black'>89</h1>
          </div>

          {/* Sales Card */}
          <div className='bg-orange-500 h-[180px] p-4 rounded-xl shadow-lg transform hover:scale-[1.02] transition-transform duration-300'>
            <div className='flex justify-between'>
              <h2 className='text-white text-xl font-extrabold opacity-90'>SALES</h2>
              <BarChartIcon className='text-white text-4xl opacity-70' />
            </div>
            <h1 className='text-5xl text-white mt-8 font-black'>$4.5K</h1>
          </div>

        </div>

        {/* CHARTS & ACTIVITY */}
        <div className='mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6'>
          
          {/* Chart 1: Bar Chart (Increased container height) */}
          <div className="p-4 bg-[#263043] rounded-xl shadow-xl h-[500px] flex flex-col items-center">
            <h2 className="text-xl font-semibold text-white mb-2 pb-2 text-center">Sales Comparison Bar Chart</h2>
            <div className="flex-grow flex justify-center items-center w-full h-full">
               <SimpleSvgBarChart />
            </div>
          </div>

          {/* Chart 2: Pie Chart (Increased container height and internal circle/text size) */}
          <div className='p-4 bg-[#263043] rounded-xl shadow-2xl h-[500px] flex flex-col items-center'>
            <h3 className='text-xl font-semibold text-white mb-2 pb-2 text-center'>User Distribution Pie Chart</h3>
            <div className="flex-grow flex justify-center items-center w-full h-full">
              <SimpleSvgPieChart />
            </div>
          </div>
        </div>

        
        
      </div>
    </div>
  );
}

export default App;