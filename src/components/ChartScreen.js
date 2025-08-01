import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Picker } from '@react-native-picker/picker';

// Import your JSON data files
import todayData from '../data/temperature_today.json';
import thisMonthData from '../data/temperature_this_month.json';
import thisYearData from '../data/temperature_this_year.json';

const screenWidth = Dimensions.get('window').width;

// Chart configuration for react-native-chart-kit
const chartConfig = {
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 1, // Optional, defaults to 2dp
  color: (opacity = 1) => `rgba(0, 100, 255, ${opacity})`, // Blue line color
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  propsForDots: {
    r: '6',
    strokeWidth: '2',
    stroke: '#0064ff',
  },
  propsForBackgroundLines: {
    strokeDasharray: '', // Solid lines for the grid
  },
};

const processData = (rawData, interval) => {
  const readings = rawData.sensor_readings.temperature;
  let labels = [];
  let values = [];

  // Logic to process data based on the selected interval
  if (interval === 'Today') {
    // Group data by 6-hour intervals and calculate the average
    const hourlyReadings = new Array(24).fill(0).map(() => []);
    readings.forEach(reading => {
      const date = new Date(reading.timestamp);
      const hour = date.getHours();
      hourlyReadings[hour].push(reading.value);
    });

    const sixHourAverages = [];
    labels = ['00:00', '06:00', '12:00', '18:00', '24:00'];
    
    // Calculate average for each 6-hour block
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
    // Group data by weeks and calculate the average
    const weeklyReadings = new Array(4).fill(0).map(() => []);
    const firstDay = new Date(readings[0].timestamp);
    const firstDayOfMonth = firstDay.getDate();

    readings.forEach(reading => {
      const date = new Date(reading.timestamp);
      const day = date.getDate();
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
    // Group data by quarters and calculate the average
    const quarterlyReadings = new Array(4).fill(0).map(() => []);
    
    readings.forEach(reading => {
      const date = new Date(reading.timestamp);
      const month = date.getMonth(); // 0 for Jan, 1 for Feb, etc.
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
    labels = ['Jan', 'Apr', 'Jul', 'Oct'];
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
  // State to manage the selected interval and chart data
  const [selectedInterval, setSelectedInterval] = useState('Today');
  const [currentChartData, setCurrentChartData] = useState({ labels: [], datasets: [{ data: [] }], title: '' });

  // useEffect to re-calculate data when the selected interval changes
  useEffect(() => {
    let data;
    switch (selectedInterval) {
      case 'Today':
        data = processData(todayData, 'Today');
        break;
      case 'This Month':
        data = processData(thisMonthData, 'This Month');
        break;
      case 'This Year':
        data = processData(thisYearData, 'This Year');
        break;
      default:
        data = processData(todayData, 'Today');
    }
    setCurrentChartData(data);
  }, [selectedInterval]);

  return (
    <View style={styles.container}>
      {/* Header section */}
      <View style={styles.header}>
        <Text style={styles.headerText}>MyCharts</Text>
      </View>

      {/* Main content area */}
      <View style={styles.content}>
        <Text style={styles.mainTitle}>Temperature Analysis</Text>

        {/* Interval selection dropdown */}
        <View style={styles.pickerContainer}>
          <Text style={styles.pickerLabel}>Select Interval:</Text>
          <Picker
            selectedValue={selectedInterval}
            style={styles.picker}
            onValueChange={(itemValue) => setSelectedInterval(itemValue)}
          >
            <Picker.Item label="Today - 6hr Interval" value="Today" />
            <Picker.Item label="This Month - Weekly" value="This Month" />
            <Picker.Item label="This Year - Quarterly" value="This Year" />
          </Picker>
        </View>

        {/* Chart display area */}
        {currentChartData.labels.length > 0 ? (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>{currentChartData.title}</Text>
            <LineChart
              data={currentChartData}
              width={screenWidth - 40}
              height={220}
              chartConfig={chartConfig}
              bezier
              style={styles.chartStyle}
            />
          </View>
        ) : (
          <Text style={styles.loadingText}>Loading chart data...</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2c3e50',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 40 : 20, // Adjust for iOS status bar
  },
  headerText: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  content: {
    padding: 20,
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
  },
  pickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    borderColor: '#ddd',
    borderWidth: 1,
    borderRadius: 8,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
  },
  pickerLabel: {
    fontSize: 16,
    color: '#555',
  },
  picker: {
    flex: 1,
    height: 50,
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
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 15,
    color: '#333',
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
});

export default ChartScreen;
