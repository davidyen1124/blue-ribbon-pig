// Breakfast for Two / 兩個人的早餐
// A slow jazz waltz for Blue Ribbon Pig. Middle C = 60, a quarter note = 1.
// Each line of the score gives the bass, the pianist's inner voices and the tune.
#include "trio.hpp"

using namespace trio;

struct Note {
    double beat;
    int key;
    double beats;
    double touch;
};

// Downbeats in seconds. Breaks between rows follow the eleven spreads.
// Breathing room for the principal's pause and a fifth bar for the last joke.
constexpr double down[] = {
      .08,   2.92,   5.74,   8.59,
    11.41,  14.34,  17.60,  20.16,
    22.90,  25.86,  28.85,  31.88,
    35.03,  38.05,  41.24,  44.46,
    47.58,  50.20,  52.71,  55.10,
    57.55,  60.51,  63.11,  65.72,
    68.48,  71.81,  75.35,  78.43,
    81.69,  84.60,  87.27,  90.35,
    93.42,  96.31,  99.37, 102.46,
   105.55, 108.42, 111.32, 114.31, 117.30,
   120.57, 123.58, 127.60
};

enum Shape { Arpeggio, Late, Early, Sway, Wait, Open };
struct Score : Trio {
    using Trio::Trio;
    int measure = -1;
    double time(double beat) const {
        const int m = measure + int(beat/3);
        const double position = (beat-3*(m-measure))/3;
        return down[m] + position*(down[m+1]-down[m]);
    }
    void line(Player player, std::initializer_list<Note> notes) {
        for (auto [b,n,d,v] : notes) {
            const double delay = player == Bass ? -.010 : .009;
            play(player, time(b)+delay+vary(.014), n, time(b+d)-time(b), v+vary(1.45));
        }
    }
    void bar(int root, std::initializer_list<int> chord, std::initializer_list<Note> tune,
             Shape shape, int approach=0, double touch=39) {
        ++measure;
        if (root) line(Bass, {{0,root,shape==Wait ? .82 : 1.68, touch+17}});
        if (approach) line(Bass, {{2.06,approach,.70,touch+7}});
        const double on = shape==Late ? .98 : shape==Wait ? 1.61 : shape==Sway ? .69 : .018;
        const double off = shape==Sway ? 1.87 : shape==Wait ? 2.42 : shape==Open ? 3.5 : 2.85;
        const double roll = shape==Arpeggio ? .31 : shape==Open ? .076 : .017;
        int i = 0;
        for (int n : chord) {
            const double b = on + roll*i++;
            line(Piano, {{b,n,off-b,touch+(i==1 ? 1 : -2)}});
        }
        if (shape==Sway) {
            double b = 2.19;
            for (int n : chord) {
                if (n!=*chord.begin()) line(Piano, {{b,n,.47,touch-8}});
                b += .020;
            }
        }
        line(Piano,tune);
    }
    void mallet(std::initializer_list<Note> notes) { line(Vibes,notes); }

    void playBook() {
        // 1. A question at the breakfast table. A-C-D, then a long breath.
        bar(0,  {41,53,57,62}, {{.14,69,.79,52},{1.01,72,.52,56},{1.64,74,1.67,60}}, Arpeggio);
        bar(40, {55,60,64}, {{.55,72,1.04,51},{1.84,67,.46,43},{2.40,69,.64,49}}, Early,35);
        bar(38, {53,60,64}, {{.03,65,1.44,53},{1.63,64,.33,42},{2.09,65,.82,46}}, Late);
        bar(31, {53,59,64}, {{.10,69,1.34,52}}, Wait,37,35);
        mallet({{2.02,74,.58,38},{2.57,72,.74,34}});

        // 2. The egg floats up. Leave a rest at the top of its arc.
        bar(31, {53,58,62}, {{.05,70,1.26,53},{1.53,69,.45,48},{2.04,67,1.05,47}}, Sway,38);
        bar(36, {52,58,62}, {{.22,64,.49,42},{.70,67,.49,47},{1.15,69,.39,53},{1.52,74,.48,55}}, Early);
        mallet({{1.89,79,.67,47}});
        bar(33, {55,60,65}, {{.12,72,.65,50},{1.70,69,.94,46}}, Late,36,37);
        mallet({{.13,69,.41,46}});
        bar(38, {54,60,65}, {{.08,69,1.28,47},{1.64,68,.30,39},{2.03,69,.35,44},{2.55,72,.51,51}}, Wait,32);

        // 3. The same theme, lower, with a borrowed minor fourth.
        bar(31, {53,58,62}, {{.06,65,.83,54},{.99,69,.51,53},{1.58,70,1.59,58}}, Arpeggio);
        bar(34, {53,56,61}, {{.63,68,1.25,50},{2.08,65,.89,46}}, Late,36);
        bar(33, {52,55,60}, {{.10,67,1.38,51},{1.62,65,.41,45},{2.09,64,.84,43}}, Early);
        bar(38, {53,57,60}, {{.05,62,2.24,49}}, Arpeggio,37,36);
        mallet({{1.56,69,1.22,34},{2.33,72,1.02,37}});

        // 4. A quiet exchange on the phone. Short bass answers, no drum kit.
        bar(36, {52,57,62}, {{.44,67,.62,48},{1.56,64,.39,46},{2.17,69,.63,52}}, Wait,35);
        bar(34, {50,57,60}, {{.11,65,1.18,49},{1.85,64,.39,44},{2.39,62,.54,43}}, Sway,32);
        bar(33, {52,55,60}, {{.15,64,.78,46},{1.10,67,.48,51},{1.70,72,1.39,56}}, Late,40);
        bar(38, {54,60,63}, {{.62,69,.82,48}}, Wait,36,34);
        mallet({{1.60,75,.37,35},{2.04,74,.60,36}});

        // 5. Unfurl the ribbon in a brighter register.
        bar(31, {53,58,62}, {{.09,70,.80,53},{1.03,72,.46,50},{1.57,74,1.13,56}}, Arpeggio,38);
        bar(36, {52,58,62}, {{.12,76,1.10,55},{1.48,74,.45,46},{2.05,72,.83,49}}, Late,35);
        mallet({{.12,79,1.78,43}});
        bar(33, {55,60,65}, {{.10,69,1.44,52},{1.70,67,.43,44},{2.14,65,.80,43}}, Sway,36);
        bar(38, {54,60,64}, {{.13,69,1.95,48},{2.35,72,.59,50}}, Early,32);

        // 6. The second toss quotes the first. This time it lands on toast.
        bar(31, {53,58,62}, {{.08,70,1.34,53},{1.61,69,.49,48},{2.18,67,.85,46}}, Late,38);
        bar(36, {52,58,62}, {{.06,64,.34,41},{.37,67,.39,46},{.71,69,.4,51},{1.04,74,.65,55}}, Early);
        mallet({{1.40,79,1.93,44}});
        bar(33, {55,60,65}, {{.52,72,1.12,49},{1.98,69,.93,45}}, Wait,34);
        bar(35, {53,57,62}, {{.06,65,1.62,48},{1.95,64,.7,41}}, Late,37,35);
        mallet({{2.50,74,.56,45}});

        // 7. Give the principal time to think, then let the harmony open out.
        bar(36, {52,58,62}, {{.16,67,.49,46}}, Wait,0,34);
        bar(41, {53,57,64}, {{.10,69,1.61,50},{1.98,72,.88,54}}, Arpeggio,40,37);
        bar(38, {53,60,64}, {{.09,74,1.48,57},{1.64,76,.49,51},{2.09,77,.99,57}}, Sway,36);
        bar(34, {53,57,62}, {{.12,74,.97,53},{1.20,72,.67,48},{2.08,69,.84,47}}, Early,35);
        mallet({{.54,77,1.26,41},{1.99,74,.92,35}});

        // 8. Three little turns and a descending piano run on the butter.
        bar(36, {52,58,62}, {{.05,67,.49,50},{.64,69,.38,45},{1.08,72,.46,54},
            {1.62,74,.39,46},{2.06,76,.55,54},{2.60,79,.42,48}}, Late,43);
        bar(41, {53,57,62}, {{.08,81,.56,60},{.72,79,.53,51},{1.35,77,.53,53},
            {1.91,76,.40,48},{2.25,74,.44,45},{2.61,72,.51,42}}, Sway,40);
        bar(38, {54,60,65}, {{.08,69,.85,51},{1.08,72,.44,49},{1.61,69,.54,45},
            {2.07,68,.31,42},{2.42,69,.34,44},{2.77,66,.31,41}}, Early,32);
        bar(31, {53,58,62}, {{.05,67,.77,53},{.95,65,.39,47},{1.48,62,.58,44}}, Late,35);
        mallet({{.94,70,.42,41}});

        // 9. His nose peeks out of the crumbs.
        bar(36, {52,58,62}, {{.14,64,.77,45},{1.61,67,.44,47},{2.09,69,.65,49}}, Wait,0,36);
        mallet({{2.68,76,.94,43}});
        bar(41, {53,57,62}, {{.06,72,1.32,54},{1.61,69,.42,46},{2.06,67,1.01,50}}, Arpeggio,40);
        bar(38, {53,60,64}, {{.08,65,1.44,47},{1.78,64,.42,44},{2.26,62,.62,45}}, Late,36);
        bar(34, {53,56,61}, {{.12,65,2.03,49}}, Arpeggio,36,35);
        mallet({{2.18,72,.77,34}});

        // 10. Back home. The opening tune slows and settles into a warm F6/9.
        bar(33, {53,60,62}, {{.16,69,.84,51},{1.01,72,.52,55},{1.64,74,1.57,58}}, Arpeggio);
        bar(38, {53,60,64}, {{.54,72,1.15,49},{1.88,69,.47,43},{2.46,67,.54,45}}, Early,36,36);
        bar(34, {53,57,62}, {{.09,65,2.46,50}}, Open,0,34);
        mallet({{.11,74,2.17,35}});
        bar(31, {53,58,62}, {{.10,67,1.34,46},{1.54,69,.47,49},{2.08,70,.84,51}}, Late,38,36);
        bar(36, {52,58,62}, {{.11,69,.73,46},{1.17,67,1.38,44},{2.51,64,.51,40}}, Arpeggio,0,35);

        // Fin. A last soft mallet at the toast, two piano notes for the steam.
        bar(41, {48,53,57,62}, {{.19,65,2.58,52},{1.83,67,.74,37},{2.62,69,2.96,43}}, Open,0,37);
        mallet({{1.10,72,2.93,44}});
    }
};

int main(int argc, char** argv) {
    if (argc!=3) {
        std::cerr << "usage: breakfast path/to/LiveRoom/bank output.wav\n";
        return 1;
    }
    Score s(argv[1], down[std::size(down)-1]);
    s.playBook();
    s.write(argv[2]);
}
