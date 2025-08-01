import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform, TouchableOpacity } from 'react-native';
import { LineChart } from 'react-native-chart-kit';

// Corrected import paths to go up two levels and into the 'src/data' folder
import todayData from '../../src/data/temperature_today.json';
import thisMonthData from '../../src/data/temperature_this_month.json';
import thisYearData from '../../src/data/temperature_this_year.json';

const screenWidth = Dimensions.get('window').width;

// Chart configuration for react-native-chart-kit
const chartConfig = {
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 1, // Optional, defaults to 2dp
  color: (opacity = 1) => `rgba(100, 150, 255, ${opacity})`, // Blue line color
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  propsForDots: {
    r: '6',
    strokeWidth: '2',
    stroke: '#007aff',
  },
  propsForBackgroundLines: {
    strokeDasharray: '', // Solid lines for the grid
  },
  propsForLabels: {
    fontSize: 10,
  },
  bezier: true, // Use a bezier curve for a smoother line
};

/**
 * Helper function to calculate daily average temperatures from high-frequency readings.
 * @param {Array} readings - Array of temperature readings.
 * @returns {Array} Array of objects with daily average values.
 */
const getDailyAverages = (readings) => {
  const dailyReadings = {};
  readings.forEach(reading => {
    const date = new Date(reading.timestamp).toISOString().split('T')[0];
    if (!dailyReadings[date]) {
      dailyReadings[date] = [];
    }
    dailyReadings[date].push(reading.value);
  });

  return Object.keys(dailyReadings).map(date => {
    const dayReadings = dailyReadings[date];
    const avg = dayReadings.length > 0
        ? dayReadings.reduce((sum, val) => sum + val, 0) / dayReadings.length
        : 0;
    return { timestamp: date, value: avg };
  });
};

/**
 * Calculates summary statistics for the temperature data.
 * @param {Array} readings - Array of all temperature readings.
 * @returns {object} An object containing daily average, total, shortest, and longest readings.
 */
const calculateSummaryStats = (readings) => {
  if (readings.length === 0) {
    return {
      dailyAvg: '0 °C',
      weeklyTotal: '0 °C',
      shortest: 'N/A',
      longest: 'N/A',
    };
  }

  const allValues = readings.map(r => r.value);
  const totalValue = allValues.reduce((sum, val) => sum + val, 0);
  const dailyAvg = (totalValue / readings.length).toFixed(2) + ' °C';

  const weeklyTotal = (readings.length > 0 ? totalValue : 0).toFixed(2) + ' °C';

  const shortestReading = readings.reduce((prev, curr) => (prev.value < curr.value ? prev : curr));
  const longestReading = readings.reduce((prev, curr) => (prev.value > curr.value ? prev : curr));

  const shortestDate = new Date(shortestReading.timestamp);
  const longestDate = new Date(longestReading.timestamp);

  const formatReading = (reading) => {
    const date = new Date(reading.timestamp);
    const day = date.getDate();
    const month = date.toLocaleString('default', { month: 'short' });
    const weekday = date.toLocaleString('default', { weekday: 'short' });
    return `${day} ${month}, ${weekday}\n${reading.value.toFixed(2)}°C`;
  };

  const shortestText = formatReading(shortestReading);
  const longestText = formatReading(longestReading);

  return {
    dailyAvg,
    weeklyTotal,
    shortest: shortestText,
    longest: longestText,
  };
};

/**
 * Calculates a score (0-100) based on how close the average temperature is to a target of 22°C.
 * A score of 100 means the average is exactly 22°C.
 * @param {Array} readings - Array of temperature readings.
 * @returns {number} The calculated score.
 */
const calculateTemperatureScore = (readings) => {
  if (readings.length === 0) return 0;

  const targetTemp = 22;
  const averageTemp = readings.reduce((sum, reading) => sum + reading.value, 0) / readings.length;

  const deviation = Math.abs(averageTemp - targetTemp);
  const maxDeviation = 10;
  let score = 100 - (deviation / maxDeviation) * 100;

  return Math.max(0, Math.min(100, Math.round(score)));
};


/**
 * Processes raw temperature data and calculates averages for a specific time interval.
 * @param {object} rawData - The raw JSON data containing sensor readings.
 * @param {string} interval - The time interval to group the data by ('Today', 'This Month', 'This Year').
 * @returns {object} The formatted data object ready for the LineChart component.
 */
const processData = (rawData, interval) => {
  const readings = rawData.sensor_readings.temperature;
  let labels = [];
  let values = [];

  if (interval === 'Today') {
    // For 'Today', we group the many readings into five 6-hour blocks.
    const hourlyReadings = new Array(24).fill(0).map(() => []);
    readings.forEach(reading => {
      const date = new Date(reading.timestamp);
      const hour = date.getHours();
      hourlyReadings[hour].push(reading.value);
    });

    const sixHourAverages = [];
    labels = ['00:00', '06:00', '12:00', '18:00', '24:00'];

    // Calculate average for each 6-hour block by taking all readings within that block.
    for (let i = 0; i < 24; i += 6) {
      const block = hourlyReadings.slice(i, i + 6);
      const allReadings = [].concat(...block);
      const avg = allReadings.length > 0
        ? allReadings.reduce((sum, val) => sum + val, 0) / allReadings.length
        : 0;
      sixHourAverages.push(avg);
    }
    values = sixHourAverages;

  } else if (interval === 'This Month') {
    // First, get daily averages from the raw high-frequency data
    const dailyAverages = getDailyAverages(readings);

    // Then, group the daily averages into four weekly blocks.
    const weeklyReadings = new Array(4).fill(0).map(() => []);
    const firstDayOfMonth = new Date(dailyAverages[0].timestamp).getDate();

    dailyAverages.forEach(reading => {
      const day = new Date(reading.timestamp).getDate();
      const weekIndex = Math.floor((day - firstDayOfMonth) / 7);
      if (weekIndex >= 0 && weekIndex < 4) {
        weeklyReadings[weekIndex].push(reading.value);
      }
    });

    const weeklyAverages = weeklyReadings.map(week => {
      const avg = week.length > 0
        ? week.reduce((sum, val) => sum + val, 0) / week.length
        : 0;
      return avg;
    });
    values = weeklyAverages;
    labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];

  } else if (interval === 'This Year') {
    // For 'This Year', we group the daily readings into four quarterly blocks.
    const quarterlyReadings = new Array(4).fill(0).map(() => []);

    readings.forEach(reading => {
      const date = new Date(reading.timestamp);
      const month = date.getMonth(); // 0 for Jan, 1 for Feb, etc.
      // Determine the quarter index (0-3) for the current reading's month.
      const quarterIndex = Math.floor(month / 3);
      quarterlyReadings[quarterIndex].push(reading.value);
    });

    const quarterlyAverages = quarterlyReadings.map(quarter => {
      const avg = quarter.length > 0
        ? quarter.reduce((sum, val) => sum + val, 0) / quarter.length
        : 0;
      return avg;
    });
    values = quarterlyAverages;
    labels = ['Q1', 'Q2', 'Q3', 'Q4'];
  }

  return {
    labels: labels,
    datasets: [
      {
        data: values,
      },
    ],
    title: interval,
  };
};

const ChartScreen = () => {
  const [selectedInterval, setSelectedInterval] = useState('Today');
  const [currentChartData, setCurrentChartData] = useState({ labels: [], datasets: [{ data: [] }], title: '' });
  const [tooltip, setTooltip] = useState({ visible: false, x: 0, y: 0, label: '', value: 0 });
  const [selectedPoints, setSelectedPoints] = useState([]);
  const [cumulativeMax, setCumulativeMax] = useState(0);

  const [summaryStats, setSummaryStats] = useState({});
  const [temperatureScore, setTemperatureScore] = useState(0);

  useEffect(() => {
    let data;
    let rawReadings;
    switch (selectedInterval) {
      case 'Today':
        data = processData(todayData, 'Today');
        rawReadings = todayData.sensor_readings.temperature;
        break;
      case 'Month':
        data = processData(thisMonthData, 'This Month');
        rawReadings = thisMonthData.sensor_readings.temperature;
        break;
      case 'Year':
        data = processData(thisYearData, 'This Year');
        rawReadings = thisYearData.sensor_readings.temperature;
        break;
      default:
        data = processData(todayData, 'Today');
        rawReadings = todayData.sensor_readings.temperature;
    }
    setCurrentChartData(data);
    setSummaryStats(calculateSummaryStats(rawReadings));
    setTemperatureScore(calculateTemperatureScore(rawReadings));
    setTooltip({ visible: false, x: 0, y: 0, label: '', value: 0 }); // Hide tooltip on interval change
    setSelectedPoints([]); // Clear selected points on interval change
  }, [selectedInterval]);

  useEffect(() => {
    if (selectedPoints.length > 0) {
      const max = Math.max(...selectedPoints);
      setCumulativeMax(max);
    } else {
      setCumulativeMax(0);
    }
  }, [selectedPoints]);

  const handleDataPointClick = (data) => {
    setTooltip({
      visible: true,
      x: data.x,
      y: data.y,
      label: currentChartData.labels[data.index],
      value: data.value,
    });
    setSelectedPoints(prevPoints => [...prevPoints, data.value]);
  };

  const handleReset = () => {
    setSelectedPoints([]);
    setCumulativeMax(0);
    setTooltip({ visible: false, x: 0, y: 0, label: '', value: 0 });
  };

  return (
    <View style={styles.container}>
      {/* Header section */}
      <View style={styles.header}>
        <Text style={styles.headerText}>Temperature Analysis</Text>
      </View>

      {/* Main content area */}
      <View style={styles.content}>
        <Text style={styles.title}>Recent Readings</Text>

        {/* Interval selection tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, selectedInterval === 'Today' && styles.activeTab]}
            onPress={() => setSelectedInterval('Today')}
          >
            <Text style={[styles.tabText, selectedInterval === 'Today' && styles.activeTabText]}>Today</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedInterval === 'Month' && styles.activeTab]}
            onPress={() => setSelectedInterval('Month')}
          >
            <Text style={[styles.tabText, selectedInterval === 'Month' && styles.activeTabText]}>Month</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedInterval === 'Year' && styles.activeTab]}
            onPress={() => setSelectedInterval('Year')}
          >
            <Text style={[styles.tabText, selectedInterval === 'Year' && styles.activeTabText]}>Year</Text>
          </TouchableOpacity>
        </View>

        {/* Chart display area */}
        {currentChartData.labels.length > 0 ? (
          <View style={styles.chartContainer}>
            <LineChart
              data={currentChartData}
              width={screenWidth - 40}
              height={220}
              chartConfig={chartConfig}
              fromZero
              onDataPointClick={handleDataPointClick}
              style={styles.chartStyle}
            />
            {tooltip.visible && (
              <View style={[styles.tooltip, { top: tooltip.y - 40, left: tooltip.x - 50 }]}>
                <Text style={styles.tooltipText}>{tooltip.label}</Text>
                <Text style={styles.tooltipText}>Temp: {tooltip.value.toFixed(2)} °C</Text>
              </View>
            )}
          </View>
        ) : (
          <Text style={styles.loadingText}>Loading chart data...</Text>
        )}

        {/* Summary Cards Section */}
        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>Daily Avg</Text>
            <Text style={styles.cardValue}>{summaryStats.dailyAvg}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>Weekly Total</Text>
            <Text style={styles.cardValue}>{summaryStats.weeklyTotal}</Text>
          </View>
        </View>

        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>Lowest</Text>
            <Text style={styles.cardValue}>{summaryStats.shortest}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>Highest</Text>
            <Text style={styles.cardValue}>{summaryStats.longest}</Text>
          </View>
        </View>
        
        {/* Temperature Score Bar Section */}
        <View style={styles.scoreBarContainer}>
          <Text style={styles.scoreText}>Temperature Score: {temperatureScore}%</Text>
          <View style={styles.scoreBar}>
            <View style={[styles.scoreFill, { width: `${temperatureScore}%` }]} />
          </View>
        </View>

        {/* About section */}
        <View style={styles.aboutContainer}>
          <Text style={styles.aboutTextTitle}>About</Text>
          <Text style={styles.aboutText}>The graph displays temperature sensor readings over time, providing a clear overview of temperature fluctuations.</Text>
        </View>

        {/* Reset button for selected points, if any */}
        {selectedPoints.length > 0 && (
          <View style={styles.averageContainer}>
            <Text style={styles.averageText}>
              Selected Points: {selectedPoints.length}
            </Text>
            <Text style={styles.averageText}>
              Maximum Value: {cumulativeMax.toFixed(2)} °C
            </Text>
            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
              <Text style={styles.resetButtonText}>Reset Selection</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 10, // Overall padding to prevent content from touching screen edges
  },
  header: {
    backgroundColor: '#ffffff',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 40 : 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 5,
  },
  headerText: {
    color: '#333',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  content: {
    padding: 10, // Adjusted content padding
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#e0e0e0',
    borderRadius: 20,
    marginBottom: 30,
    padding: 5,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 20,
  },
  activeTab: {
    backgroundColor: '#007aff',
  },
  tabText: {
    fontSize: 16,
    color: '#333',
    fontWeight: 'bold',
  },
  activeTabText: {
    color: '#fff',
  },
  chartContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    position: 'relative',
  },
  chartStyle: {
    marginVertical: 8,
    borderRadius: 16,
  },
  loadingText: {
    textAlign: 'center',
    marginTop: 50,
    fontSize: 16,
    color: '#888',
  },
  tooltip: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 8,
    borderRadius: 8,
    zIndex: 10,
  },
  tooltipText: {
    color: '#fff',
    fontSize: 12,
  },
  averageContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#e6f2ff',
    borderRadius: 8,
    borderColor: '#0064ff',
    borderWidth: 1,
  },
  averageText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0064ff',
    marginBottom: 5,
  },
  resetButton: {
    marginTop: 10,
    backgroundColor: '#e74c3c',
    padding: 10,
    borderRadius: 5,
    alignSelf: 'flex-start',
  },
  resetButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  summaryContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
    marginHorizontal: 5, // Added some horizontal margin to the container itself
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 15,
    marginHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 14,
    color: '#888',
    marginBottom: 5,
  },
  cardValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  scoreBarContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    marginHorizontal: 5, // Added horizontal margin
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 5,
  },
  scoreText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },
  scoreBar: {
    height: 10,
    backgroundColor: '#e0e0e0',
    borderRadius: 5,
    overflow: 'hidden',
  },
  scoreFill: {
    height: '100%',
    backgroundColor: '#4caf50',
    borderRadius: 5,
  },
  aboutContainer: {
    marginTop: 20,
  },
  aboutTextTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  aboutText: {
    fontSize: 14,
    color: '#666',
  }
});

export default ChartScreen;
