// Offline stereo sampler for the three acoustic instruments in Breakfast for Two.
#pragma once
#include <sndfile.hh>
#include <algorithm>
#include <array>
#include <cmath>
#include <filesystem>
#include <iostream>
#include <map>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

namespace trio {
constexpr int rate = 48000;
using Stereo = std::array<float, 2>;
using Track = std::vector<Stereo>;
using std::string;

struct Sample {
    Track frames;
    double sampleRate, level = 0;
    explicit Sample(const std::filesystem::path& path) {
        SndfileHandle f(path.string());
        if (f.channels() != 2 || f.frames() < 1000)
            throw std::runtime_error("Missing or invalid instrument: " + path.string());
        frames.resize(f.frames());
        sampleRate = f.samplerate();
        if (f.readf(frames.front().data(), f.frames()) != f.frames())
            throw std::runtime_error("Incomplete recording: " + path.string());
        // Reference the energy just after the hammer, pluck or mallet hits.
        // Leave each take's attack and decay intact.
        const int window = int(.04 * sampleRate);
        for (int start = 0; start < window*7; start += window/2) {
            double sum = 0;
            for (int i = start; i < start + window; i++)
                for (auto x : frames[i]) sum += x*x;
            level = std::max(level, std::sqrt(sum/(2*window)));
        }
    }

    Stereo read(double position) const {
        const int i = int(position);
        const float t = position-i;
        Stereo value;
        for (int ch : {0,1}) {
            const float a = frames[i-1][ch], b = frames[i][ch];
            const float c = frames[i+1][ch], d = frames[i+2][ch];
            value[ch] = b + .5f*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
        }
        return value;
    }
};

// Small dining room. Eight different reflection paths, with a diffuse,
// progressively darker tail. Only the reflections lose high frequencies.
class Room {
    struct Path {
        std::vector<float> buffer;
        int index = 0;
        float memory = 0, gain;
        Path(int length) : buffer(length), gain(std::pow(.001, length/(rate*1.32))) {}
    };
    Path paths[8] = {1237,1481,1699,2017,2251,2539,2791,3163};
public:
    void process(Track& music) {
        for (auto& frame : music) {
            float reflection[8], sum = 0;
            for (int i=0; i<8; i++) {
                auto& line = paths[i];
                line.memory += .60f*(line.buffer[line.index] - line.memory);
                sum += reflection[i] = line.memory;
            }
            for (int i=0; i<8; i++) {
                auto& line = paths[i];
                line.buffer[line.index] = frame[i%2] + line.gain*(reflection[i] - .25f*sum);
                line.index = (line.index+1) % line.buffer.size();
            }
            for (int ch : {0,1}) {
                frame[ch] += .083f*(reflection[ch] - reflection[ch+2]
                                  + reflection[ch+4] + reflection[ch+6]);
            }
        }
    }
};

enum Player { Piano, Bass, Vibes };
struct Trio {
    std::filesystem::path bank;
    std::map<string, Sample> samples;
    std::map<int, int> takes;
    std::mt19937 random{20261212};
    Track music;
    explicit Trio(const char* folder, double seconds) : bank(folder), music(std::lround(seconds*rate)) {}
    double vary(double width) { return (2.*random()/random.max()-1)*width; }

    void play(Player who, double when, int note, double hold, double touch) {
        int root = note, layer = 1, take = 1;
        double cents = 0, gain, release, pan, width;
        const char* name;
        if (who == Bass) {
            name = "bass";
            // Natural pitch offsets of the two soft pizzicato takes, in cents.
            static const std::map<int,Stereo> tuning = {
                {30,{-12,-9}},{34,{-8,-7}},{36,{-12,-14}},{38,{6,1}},
                {40,{-11,9}},{42,{-10,-12}},{44,{-28,-23}},{45,{41,30}},
                {49,{3,7}},{52,{2,1}}
            };
            root = std::min_element(tuning.begin(), tuning.end(), [note](auto a, auto b){
                return abs(a.first-note) < abs(b.first-note);
            })->first;
            take += takes[root]++%2;
            cents = -tuning.at(root)[take-1];
            gain = .128 * std::pow(touch/62, 1.28);
            release = .27; pan = -.10; width = .32;
        } else if (who == Vibes) {
            name = "vibes";
            static const int keys[] = {67,71,74,77,81,84,88};
            root = *std::min_element(std::begin(keys),std::end(keys),[note](int a,int b){
                return abs(a-note) < abs(b-note);
            });
            gain = .046 * std::pow(touch/60, 1.45);
            release = .55; pan = .22; width = .78;
        } else {
            name = "piano";
            root = 3*((note+1)/3);
            layer = touch < 44 ? 4 : touch < 59 ? 6 : 8;
            gain = .077 * std::pow(touch/60, 1.5);
            release = note > 68 ? .72 : .52;
            pan = -.06; width = .89;
        }
        const auto file = string(name)+"_"+std::to_string(root)+"_"+
                          std::to_string(layer)+"_"+std::to_string(take)+".flac";
        const auto& sample = samples.try_emplace(file, bank/file).first->second;
        const double step = sample.sampleRate/rate * std::exp2((note-root+cents*.01)/12.);
        const int start = std::lround(when*rate);
        const int length = std::min({int((hold+release)*rate), int((sample.frames.size()-4)/step),
                                     int(music.size())-start});
        for (int i = 0; i < length; ++i) {
            const auto x = sample.read(1+i*step);
            const double mid = .5*(x[0]+x[1]), side = width*.5*(x[0]-x[1]);
            const double env = std::min({1., i/(.001*rate), (length-1-i)/(.025*rate)})
                             * std::exp(-5*std::max(0., i/double(rate)-hold)/release);
            const double amp = gain*env/sample.level;
            music[start+i][0] += amp*(mid+side)*std::sqrt(1-pan);
            music[start+i][1] += amp*(mid-side)*std::sqrt(1+pan);
        }
    }

    void write(const char* output) {
        Room().process(music);
        SndfileHandle f(output, SFM_WRITE, SF_FORMAT_WAV|SF_FORMAT_FLOAT, 2, rate);
        if (f.writef(music.front().data(), music.size()) != sf_count_t(music.size()))
            throw std::runtime_error("Cannot write stereo master");
        std::cout << samples.size() << " acoustic samples, " << music.size()/double(rate) << " seconds\n";
        for (const auto& [key, _] : samples) std::cout << key << '\n';
    }
};
} // namespace trio
