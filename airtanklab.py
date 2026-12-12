"""run this file and keep the terminal open while using the lab"""
import json
import math
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer

import tank


class Lab(SimpleHTTPRequestHandler):
    def do_POST(self):
        try:
            # read the settings or tank values the browser sent over
            size = int(self.headers.get('Content-Length', 0))
            if not 0 <= size <= 12000:
                raise ValueError('Request too large.')
            data = json.loads(self.rfile.read(size) or '{}')
            # the tabs need these settings before the first run
            if self.path == '/api/setup':
                result = dict(defaults=tank.defaults, limits=tank.limits, missions=tank.missions,
                              free_limits=tank.free_limits)
            elif self.path == '/api/studies':
                result = tank.studies()
            elif self.path == '/api/validation':
                result = tank.validate()
            else:
                inputs = tank.settings(data['p'])
                if self.path == '/api/start':
                    # start with the settings on the screen
                    state = tank.initial(inputs)
                    row = tank.readings(inputs, state)
                    # show the starting point on the graphs before any air goes in
                    first_row = {'t': 0}
                    first_row.update(row)
                    result = {'state': state, 'row': first_row}
                elif self.path in ('/api/step', '/api/discharge'):
                    # this is just the next part of the run, not the full fill time
                    seconds = float(data['seconds'])
                    target = float(data['target'])
                    state = data['state']
                    if not 0 < seconds <= 12:
                        raise ValueError('Invalid simulation state.')
                    if not 0 <= target <= 1000:
                        raise ValueError('Invalid simulation state.')
                    if len(state) != 5:
                        raise ValueError('Invalid simulation state.')

                    # don't let infinity or a missing numeric result carry over to the next step
                    for number in state:
                        if not math.isfinite(number):
                            raise ValueError('Invalid simulation state.')
                    # the first two values are mass and energy, so both have to be positive
                    mass = state[0]
                    energy = state[1]
                    if mass <= 0 or energy <= 0:
                        raise ValueError('Invalid simulation state.')
                    # opening the hose uses a different calculation than filling the tank
                    if self.path == '/api/discharge':
                        result = tank.discharge(inputs, state, seconds)
                    else:
                        use_free_play_limits = data.get('free_play') is True
                        result = tank.advance(inputs, state, seconds, target, guard=use_free_play_limits)
                else:
                    self.send_error(404)
                    return
            reply = json.dumps(result, allow_nan=False).encode()
            self.send_response(200)
        except (ValueError, TypeError, KeyError, ArithmeticError) as error:
            reply = json.dumps(dict(error=str(error))).encode()
            self.send_response(400)
        # send errors back in the same format as the results
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(reply)))
        self.end_headers()
        self.wfile.write(reply)

    # keep the terminal from printing a line for every graph update
    def log_message(self, *args):
        pass


if __name__ == '__main__':
    # look for the web folder next to this file even if the terminal is somewhere else
    folder = Path(__file__).resolve().parent / 'web'
    handler = partial(Lab, directory=str(folder))
    try:
        server = ThreadingHTTPServer(('127.0.0.1', 8050), handler)
    except OSError:
        # let the computer pick a free port if 8050 is taken
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    url = f'http://127.0.0.1:{server.server_port}'
    print(f'Open {url} in your browser. Press Ctrl+C here to stop.', flush=True)
    # give the server a moment to start before opening the page
    Timer(0.5, webbrowser.open, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
